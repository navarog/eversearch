/**
 * What every browser test shares. The game, its cards and the things to look
 * for all come from src/game/config.ts and data/, so a site made from the kit
 * runs the same tests against its own game.
 *
 * Every test also watches the page: a console error, a failed request, a
 * request to any other host or an HTTP error fails the test. Requests to
 * Google Analytics are always cut off, so no test ever sends a real hit, and
 * so is every request to another host than this machine's: none leaves the
 * browser. A site whose visits are counted without cookies (`count` in the
 * config) counts on its published host alone, so a test of that count shows
 * the build under the published address and answers in the counter's place
 * (`test.use({ published: true })`): neither host is ever asked.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test as base, expect, type Browser, type BrowserContext, type BrowserContextOptions, type Page, type Route } from '@playwright/test';
import { game as config } from '../src/game/config.ts';
import { GRID_GAP, gridColumns, gridTightWidths, groundShown, withBuild, type AnyCard, type AnyGame, type BuildConfig } from '../src/kit/core/define.ts';
import { cardSlugs } from '../src/kit/core/slugs.ts';
import { groundAssets, madeByModel, modelAssets, onGround as standsOnGround, permittedAssets, withoutPictures, type AssetSource } from '../src/kit/core/sources.ts';
import { parseView, viewQuery } from '../src/kit/core/url.ts';
import { EMPTY_VIEW, defaultSection, sectionFacts, type ViewState } from '../src/kit/core/view.ts';

/**
 * What only the build and the workflow read (`deploy`, `robots`, and the switch for the files on a
 * ground), when the site keeps it in `src/game/build.ts`, where the page does not get it; undefined
 * for a site without that file.
 */
const buildFile = new URL('../src/game/build.ts', import.meta.url);
export const buildOnly: BuildConfig | undefined = existsSync(buildFile) ? ((await import(buildFile.href)) as { build: BuildConfig }).build : undefined;
/** The game as the build sees it: the config, with those settings. */
export const game: AnyGame = withBuild<AnyGame>(config, buildOnly);
/** The config as the page gets it. */
export const pageConfig: AnyGame = config;

/**
 * `data/sources.json` as it is in the repository, and the files of it that stand on a ground: nobody
 * licensed them and nobody permitted the site to show them. The switch of `src/game/build.ts` says
 * whether the site shows them (`onGround`) or has taken them off (`offGround`). One of the two lists is
 * empty, and both are in a site without such a file.
 */
export const sourcesOnRecord = (JSON.parse(readFileSync(new URL('../data/sources.json', import.meta.url), 'utf8')) as { assets: AssetSource[] }).assets;
const grounded = groundAssets(sourcesOnRecord);
export const onGround = groundShown(buildOnly) ? grounded : [];
export const offGround = groundShown(buildOnly) ? [] : grounded;

/** `data/cards.json` as it is in the repository. */
export const cardsOnRecord = (JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url), 'utf8')) as { cards: AnyCard[] }).cards;
const pictureFields = Object.entries(game.fields).flatMap(([name, def]) => (def.kind === 'picture' ? [name] : []));
/** The cards as the page gets them: while the files on a ground are switched off, without the pictures that are such files. */
export const cards = offGround.length > 0 ? withoutPictures(cardsOnRecord, pictureFields, offGround) : cardsOnRecord;
export const slugs = cardSlugs(cards);
export const basePath = game.site.basePath;
export const cardById = (id: string) => cards.find((card) => card.id === id)!;
export const cardPath = (id: string) => `${basePath}card/${slugs.get(id)}/`;

/**
 * A game with sections (`sections` in the config) shows one of them at a time. `sections` has what each
 * holds: how many cards, its filters, sort orders and values. A game without has one list, named ''.
 */
export const sections = sectionFacts(game, cards);
export const sectionField = game.sections?.field;
/** The section of the plain address, and the cards, filters and sort orders a visitor finds there. */
export const firstSection = defaultSection(game);
export const listed = sectionField ? cards.filter((card) => card[sectionField] === firstSection) : cards;
export const filters = sections[firstSection]!.filters.filter((filter) => !filter.hidden);
export const sorts = sections[firstSection]!.sorts;
/** The address of a section's list, as a query. */
export const sectionQuery = (section: string) => viewQuery(game, { ...EMPTY_VIEW, section });

/**
 * The list the inherited tests work on, as a query. It is the plain address (`''`) unless the site names
 * another (`e2e.whole` in the config): a site whose plain address shows a browser that has kept nothing
 * a part of its cards names the address that shows them all (`'?game=a,b,c'`). Every test that needs
 * the list opens that address, with `openList`, and `listed`, `filters` and `sorts` are about it.
 */
export const whole = game.e2e.whole ?? '';
/** That address with more asked of the list: `listQuery('?find=lantern')`. With nothing more, the list itself. */
export const listQuery = (more = ''): string => (whole === '' ? more : more === '' ? whole : `${whole}&${more.replace(/^\?/, '')}`);
/** What that address turns on, as a view; nothing for a site that names none. */
const wholeView = parseView(game, whole);
/**
 * A view as it is asked of that list: what the list's own address turns on stays on beside it. For a
 * test that writes an address with `viewQuery`; a site that names no address gets the view back as it is.
 */
export const listView = (view: ViewState): ViewState =>
  whole === '' ? view : { ...view, chips: { ...wholeView.chips, ...view.chips }, ranges: { ...wholeView.ranges, ...view.ranges }, toggles: { ...wholeView.toggles, ...view.toggles } };
/**
 * How many of the filters in the panel that address turns on: the "Filters" button counts them with
 * the ones a test turns on, and "Clear all" is offered while they are on. Read from the address and the
 * config, not from the kit's own count.
 */
export const listFilters = [...new Set(new URLSearchParams(whole).keys())].filter((id) => game.filters.some((filter) => filter.id === id && !filter.hidden)).length;
/** The address of every list of the site, as a query: one for a game without sections. */
export const lists = Object.keys(sections)
  .filter((section) => sections[section]!.total > 0)
  .map((section) => whole || sectionQuery(section));

/** Cards that carry a picture (a field of the kind `picture`), if the game has any. */
export const pictureField = Object.entries(game.fields).find(([, def]) => def.kind === 'picture')?.[0];
export const cardsWithPicture = pictureField ? cards.filter((card) => typeof card[pictureField] === 'string') : [];

/**
 * The entries of `data/sources.json` as the page gets them (without the files on a ground while those
 * are switched off); those of them that are shown with the permission of their owners and are not
 * open; and the pictures a model made, which a site shows on its owner's ruling only.
 */
export const sources = offGround.length > 0 ? sourcesOnRecord.filter((entry) => !standsOnGround(entry)) : sourcesOnRecord;
export const byModel = modelAssets(sources);
export const permitted = permittedAssets(sources).filter((entry) => !madeByModel(entry));

/** The card texts of another language (`data/cards.<language>.json`), if the game has them. */
export function cardTranslations(language: string): Record<string, { name?: string }> {
  const file = new URL(`../data/cards.${language}.json`, import.meta.url);
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Record<string, { name?: string }>) : {};
}

/**
 * What Google's counter is named with: its three hosts, and the two words of its tag, the switch
 * that turns it off and an id of its form. The kit has no way to count with Google Analytics: no
 * page asks such a host, and no built file names one. A request to one is a request to another host
 * like any other: stopped before it leaves the browser, and the test that made it fails, with a
 * sentence of its own (`toAnotherHost`).
 */
export const GOOGLES_COUNTER = { hosts: ['google-analytics.com', 'googletagmanager.com', 'analytics.google.com'], words: /\bgtag\b|\bdataLayer\b|ga-disable|\bG-[A-Z0-9]{6,}\b/ } as const;
/** What a text names of Google's counter: the first host or word of it that is found there; null where none is. */
export const namesGooglesCounter = (text: string): string | null => GOOGLES_COUNTER.hosts.find((host) => text.includes(host)) ?? GOOGLES_COUNTER.words.exec(text)?.[0] ?? null;

/**
 * The site's count addresses (`count` in the config): where its visits are counted without cookies,
 * and its page views; `''` for one the site does not name. With no address for visits there is none
 * for page views either.
 */
const visitsAt = typeof game.count?.visits === 'string' ? game.count.visits : '';
export const countAt = { visits: visitsAt, views: visitsAt !== '' && typeof game.count?.views === 'string' ? game.count.views : '' } as const;
/** The addresses the site counts at: none, one or two. */
export const countAddressList: readonly string[] = [countAt.visits, countAt.views].filter((address) => address !== '');
/** Whether a request goes to one of the site's count addresses. */
const toCountAddress = (url: URL): boolean => countAddressList.includes(url.origin + url.pathname);
/**
 * The hosts of a counter: the site's count addresses, GoatCounter's own hosts and the host its
 * script is served from. No browser test ever sends a request to one of them.
 */
const COUNTER_HOSTS = /(^|\.)goatcounter\.com$|^gc\.zgo\.at$/;
const countHosts = countAddressList.map((address) => new URL(address).hostname);
export const isCounter = (address: string | URL): boolean => {
  const { hostname } = new URL(address);
  return COUNTER_HOSTS.test(hostname) || countHosts.includes(hostname);
};

/**
 * What a test is told of a request its page made to another host than its own: the problem it fails
 * with. A host of Google's counter is named as that.
 */
export const toAnotherHost = (url: string): string => {
  const { hostname } = new URL(url);
  const googles = GOOGLES_COUNTER.hosts.some((host) => hostname === host || hostname.endsWith(`.${host}`));
  return googles ? `request to Google's counter, which the kit has no way to count with: ${url}` : `request to another host: ${url}`;
};

/** What a context's fixtures cut off, as it comes. */
interface CutOff {
  readonly counter: string[];
  readonly elsewhere: string[];
}
const cutOffIn = new WeakMap<BrowserContext, CutOff>();
/**
 * The requests of a prepared context that never left the browser: those to a counter's hosts
 * (`counter`) and those to any other host than this machine's (`elsewhere`), as they come.
 */
export const cutOff = (context: BrowserContext): CutOff => cutOffIn.get(context) ?? { counter: [], elsewhere: [] };

/** This machine's server, where the build is served under the base path (`baseURL` of the Playwright config). */
const localOrigin = (): string => new URL(base.info().project.use.baseURL ?? 'http://127.0.0.1').origin;

/**
 * For a spec that opens a browser context of its own (`browser.newContext()`): what the context of every
 * other test gets from these fixtures. The hosts of a counter and every other host than this machine's
 * are cut off: a request to one is stopped before it leaves the browser, and the page sees a request
 * that failed. `cutOff(context)` has the requests that were stopped, as they come.
 */
export async function prepareContext(context: BrowserContext): Promise<void> {
  const stopped: CutOff = { counter: [], elsewhere: [] };
  cutOffIn.set(context, stopped);
  // The route that is added last is asked first: so the widest one first.
  const local = localOrigin();
  await context.route(
    (url) => /^https?:$/.test(url.protocol) && url.origin !== local,
    (route) => {
      stopped.elsewhere.push(route.request().url());
      return route.abort('blockedbyclient');
    },
  );
  await context.route(isCounter, (route) => {
    stopped.counter.push(route.request().url());
    return route.abort('blockedbyclient');
  });
}

// ---- A visit with the browser's own cache on, behind a host that answers as a published one does

/** A request as the stand-in host answered it. */
export interface Answered {
  /** The file that was asked for, as the site names it: its path under the base path, `''` for the front page. */
  readonly file: string;
  /** Whether the browser asked with what it holds of the file (`If-None-Match` or `If-Modified-Since`). */
  readonly conditional: boolean;
  readonly status: number;
  /** The bytes of the body that was sent: none with a 304. */
  readonly bytes: number;
}

/** What `openWithBrowserCache` hands a test. */
export interface CachedVisit {
  /** The context: service workers allowed, and no route on it. */
  readonly context: BrowserContext;
  /** The site's address on the stand-in host. */
  readonly home: string;
  /**
   * The files of the build by the worker's own list: `saved` are the ones it saves on its first visit,
   * `others` every other file that is no page, the smallest first. One of those is saved when it is
   * first asked for.
   */
  readonly files: { readonly saved: readonly string[]; readonly others: readonly string[] };
  /** Every request the host answered, as they came. */
  readonly answered: readonly Answered[];
  /** The name of the cache that the worker of the version the host serves keeps its files in. */
  cache(): string;
  /**
   * Publishes a new version: from now on the host answers with it. The version is a folder of its own
   * beside the build, with the files given here in the place of the build's and a worker whose version
   * differs; every other file is the build's.
   */
  publish(changed: Readonly<Record<string, string | Uint8Array>>): void;
  /** Has the page's browser look for the published worker, and waits until that worker controls the page and the caches of other versions are gone. */
  newWorker(page: Page): Promise<void>;
  /** What the page is given when it asks for a file: the SHA-256 of its bytes, or `null` where the request failed. */
  given(page: Page, file: string): Promise<string | null>;
  /** What a cache of the site holds of a file (left out: the cache of the version the host serves): the SHA-256 of its bytes, or `null` where it holds none. */
  kept(page: Page, file: string, cache?: string): Promise<string | null>;
  /** The host stops answering: a browser that asks it is refused the connection. */
  unreachable(): Promise<void>;
  /** Closes the visit's browser and the host. */
  close(): Promise<void>;
}

const HOSTED_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};
/** The SHA-256 of some bytes, as `given` and `kept` of a visit say it. */
export const sumOf = (bytes: string | Uint8Array): string => createHash('sha256').update(bytes).digest('hex');

/**
 * Opens the built site for a test of what the site's worker does with the browser's own cache: the one
 * context of the suite that is not given to `prepareContext`, and the reason is the test's subject.
 * A route on a context switches the browser's own cache off, and `prepareContext` cuts a context off by
 * routes: in a context it has prepared, a worker is never handed a copy that the browser kept.
 *
 * So this context has no route, in a browser of its own, behind a stand-in for the published host on
 * this machine. The host serves the build under the base path and answers as a host of static files
 * does in what a browser's cache goes by: `Cache-Control: max-age=600`, an `ETag` by the file's bytes,
 * `Last-Modified`, and a 304 with no body to a request that names what the browser holds. It keeps a
 * line for every request (`answered`) and can publish a second version (`publish`).
 *
 * The visit is cut off all the same, twice:
 *
 * - its browser is started with a rule by which no host but `127.0.0.1` is found: a request to any
 *   other, by a name or by a number, of a page or of the worker, ends before a connection is made
 *   (`net::ERR_NAME_NOT_RESOLVED`);
 * - a listener on every request of the context, the worker's own among them, fails the test at the
 *   first address that is not this machine's. A listener stops nothing: it is told of a request as it
 *   leaves, and the test goes on to its end and fails there.
 *
 * Neither is shown what is no request of a page or a worker (a connection the browser makes for itself).
 *
 * The host listens on the port it is given. Left out, that is the port after the suite's own
 * (`KIT_PORT` + 1), and one further for each browser the suite runs beside the first.
 *
 * Call `close()` when the test is done, in a `finally`.
 */
export async function openWithBrowserCache(browser: Browser, contextOptions: BrowserContextOptions = {}, port?: number): Promise<CachedVisit> {
  const dist = fileURLToPath(new URL('../dist/', import.meta.url));
  const listening = port ?? Number(new URL(localOrigin()).port) + 1 + base.info().parallelIndex;
  const origin = `http://127.0.0.1:${listening}`;

  // The build, by its worker's own list.
  const worker = readFileSync(path.join(dist, 'sw.js'), 'utf8');
  const saved = JSON.parse(/const PRECACHE = (\[.*?\]);/s.exec(worker)?.[1] ?? 'null') as string[] | null;
  const built = /const VERSION = "([^"]+)";/.exec(worker)?.[1];
  if (!saved || !built) throw new Error('dist/sw.js has no list and no version: is the site built with `offline: true`?');
  const filesIn = (folder: string): string[] =>
    readdirSync(path.join(dist, folder), { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? filesIn(`${folder}${entry.name}/`) : [`${folder}${entry.name}`]));
  const others = filesIn('')
    .filter((file) => !saved.includes(file) && !file.endsWith('.html') && file !== 'sw.js')
    .map((file) => ({ file, bytes: statSync(path.join(dist, file)).size }))
    .sort((a, b) => a.bytes - b.bytes || (a.file < b.file ? -1 : 1))
    .map(({ file }) => file);

  // The published version: its folder (none while the build itself is served), when it was published, its worker's version.
  const since = (time: number) => new Date(Math.floor(time / 1000) * 1000);
  let version = { folder: null as string | null, stamp: since(Date.now() - 300_000), name: built };
  const answered: Answered[] = [];
  const server = createServer((request, response) => {
    const { folder, stamp } = version;
    let pathname: string;
    try {
      pathname = decodeURIComponent(new URL(request.url ?? '/', origin).pathname);
    } catch {
      pathname = '';
    }
    const asked = pathname.startsWith(basePath) ? pathname.slice(basePath.length) : pathname;
    const answer = (status: number, headers: Record<string, string>, body?: Uint8Array) => {
      const sent = body && request.method !== 'HEAD' ? body : undefined;
      response.writeHead(status, { ...headers, ...(body ? { 'Content-Length': String(body.length) } : {}) });
      response.end(sent);
      answered.push({ file: asked, conditional: Boolean(request.headers['if-none-match'] ?? request.headers['if-modified-since']), status, bytes: sent?.length ?? 0 });
    };
    const inVersion = (file: string): string | null => {
      const own = folder === null ? null : path.join(folder, file);
      if (own && existsSync(own) && statSync(own).isFile()) return own;
      const of = path.join(dist, file);
      return of.startsWith(dist) && existsSync(of) && statSync(of).isFile() ? of : null;
    };
    if ((request.method !== 'GET' && request.method !== 'HEAD') || !pathname.startsWith(basePath)) return answer(404, { 'Content-Type': 'text/plain; charset=utf-8' }, Buffer.from('404\n'));
    const file = inVersion(asked === '' || asked.endsWith('/') ? `${asked}index.html` : asked);
    // A folder asked for without its slash is sent on to the folder, as on the published host.
    if (!file && inVersion(`${asked}/index.html`)) return answer(301, { Location: `${basePath}${asked}/` });
    const found = file ?? inVersion('404.html');
    if (!found) return answer(404, { 'Content-Type': 'text/plain; charset=utf-8' }, Buffer.from('404\n'));
    const body = readFileSync(found);
    const etag = `"${createHash('sha1').update(body).digest('hex').slice(0, 20)}"`;
    const kept = { 'Cache-Control': 'max-age=600', ETag: etag, 'Last-Modified': stamp.toUTCString() };
    // What the browser holds is named by its ETag first, then by its time.
    const named = request.headers['if-none-match'];
    const time = Date.parse(request.headers['if-modified-since'] ?? '');
    const held = named !== undefined ? named.split(',').some((tag) => tag.trim().replace(/^W\//, '') === etag) : !Number.isNaN(time) && time >= stamp.getTime();
    if (file && held) return answer(304, kept);
    return answer(file ? 200 : 404, { ...kept, 'Content-Type': HOSTED_TYPES[path.extname(found)] ?? 'application/octet-stream' }, body);
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', (error) => reject(new Error(`the stand-in host cannot listen on port ${listening} (the suite's own port, KIT_PORT, and the ones after it are its browsers'): ${String(error)}`)));
    server.listen(listening, '127.0.0.1', resolve);
  });
  let listens = true;
  const unreachable = async () => {
    if (!listens) return;
    listens = false;
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  };

  // The browser of this visit: no host name is resolved in it.
  let own: Browser;
  try {
    own = await browser.browserType().launch({ args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
  } catch (error) {
    await unreachable();
    throw error;
  }
  const context = await own.newContext({ ...contextOptions, baseURL: origin, serviceWorkers: 'allow' });
  context.on('request', (request) => {
    const url = new URL(request.url());
    if (!/^(https?|wss?):$/.test(url.protocol) || ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) return;
    // The test fails with this, and goes on: nothing is thrown at whoever tells of the request.
    expect.soft(request.serviceWorker() ? 'the worker' : 'a page', toAnotherHost(request.url())).toBe('nobody');
  });

  const cache = () => `kit:${basePath}:${version.name}`;
  const address = (file: string) => `${origin}${basePath}${file}`;
  return {
    context,
    home: address(''),
    files: { saved, others },
    answered,
    cache,
    publish(changed) {
      const name = sumOf(`${version.name}\n${Object.entries(changed).map(([file, bytes]) => `${file}\n${sumOf(bytes)}`).join('\n')}`).slice(0, 16);
      const folder = base.info().outputPath(`version-${name}`);
      for (const [file, bytes] of Object.entries({ ...changed, 'sw.js': worker.replace(`const VERSION = "${built}";`, `const VERSION = "${name}";`) })) {
        mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
        writeFileSync(path.join(folder, file), bytes);
      }
      version = { folder, stamp: since(Date.now()), name };
    },
    async newWorker(page) {
      await page.evaluate(async () => {
        await (await navigator.serviceWorker.getRegistration())?.update();
      });
      // The new worker deletes the caches of other versions as it takes over, and then controls the page.
      await expect
        .poll(() => page.evaluate(async () => ({ caches: await caches.keys(), controls: navigator.serviceWorker.controller?.state ?? 'no worker' })), {
          message: "the site's caches and the worker that controls the page, once the worker of the new version has taken over",
          timeout: 20_000,
        })
        .toEqual({ caches: [cache()], controls: 'activated' });
    },
    given: (page, file) =>
      page.evaluate(async (asked) => {
        const sum = async (bytes: ArrayBuffer) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (byte) => byte.toString(16).padStart(2, '0')).join('');
        try {
          const response = await fetch(asked);
          return response.ok ? await sum(await response.arrayBuffer()) : null;
        } catch {
          return null;
        }
      }, address(file)),
    kept: (page, file, name = cache()) =>
      page.evaluate(
        async ([asked, from]) => {
          const sum = async (bytes: ArrayBuffer) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (byte) => byte.toString(16).padStart(2, '0')).join('');
          const held = (await caches.has(from!)) ? await (await caches.open(from!)).match(asked!) : undefined;
          return held ? await sum(await held.arrayBuffer()) : null;
        },
        [address(file), name],
      ),
    unreachable,
    async close() {
      await own.close();
      await unreachable();
    },
  };
}

// ---- The published site, and a stand-in for the counter

/** The site's address as it is published: where its visits are counted, and nowhere else. */
export const publishedHome = `${game.site.origin}${basePath}`;

/**
 * A route that answers for another host, for as long as its context is open. A test may end, or
 * close a context of its own, while a request of the page is still on its way (a picture, a font, a
 * count). The context then closes under the route: what the route asks of it fails, and Playwright
 * takes what a route throws for a failure of the test. So what is thrown once the context closes is
 * dropped: the request was left behind, not refused. While the context is open it is thrown on.
 */
function whileOpen(context: BrowserContext, answer: (route: Route) => Promise<unknown>): (route: Route) => Promise<void> {
  return async (route) => {
    try {
      await answer(route);
    } catch (error) {
      if (!context.isClosed()) throw error;
    }
  };
}

/**
 * Shows the build under another host's name in this context (left out: the site's published one):
 * every request to that host is answered by this machine's server, which serves `dist/` the way the
 * host does (the base path, a folder's page, `404.html`). The host itself is never asked.
 *
 * For a context whose service worker is blocked, as every test is given it (`serviceWorkers: 'block'`
 * in `playwright.config.ts`): a route is not shown the requests a service worker takes, and under
 * that host's name those would ask the host itself.
 */
export async function showBuildAt(context: BrowserContext, origin: string = game.site.origin): Promise<void> {
  const local = localOrigin();
  await context.route(
    (url) => url.origin === origin,
    whileOpen(context, async (route) => {
      const url = new URL(route.request().url());
      const response = await context.request.fetch(local + url.pathname + url.search, { method: route.request().method(), maxRedirects: 0, failOnStatusCode: false });
      await route.fulfill({ response });
    }),
  );
}

/** A request as the stand-in for the counter was sent it, whole. */
export interface Counted {
  readonly method: string;
  /** The address as it was sent, with its query. */
  readonly url: string;
  /** The count address it went to. */
  readonly address: string;
  /** The fields of its query. */
  readonly fields: Readonly<Record<string, string>>;
  /** Every header the browser sent with it, a cookie too. */
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string | null;
}
/**
 * How the stand-in answers: as the counter does (`'ok'`), with a status (429 where a browser sends
 * too much, 500), not at all (`'refused'`, or `'hanging'`: never answered), or `'none'`: no stand-in,
 * so the request is stopped like any other to a host that is not this machine's.
 */
export type CounterAnswer = 'ok' | 429 | 500 | 'refused' | 'hanging' | 'none';
const countedIn = new WeakMap<BrowserContext, Counted[]>();
/** The cookie the stand-in's answer sets: a browser that kept a cookie of the counter's would have this one. */
export const STAND_IN_COOKIE = 'from-the-stand-in';

/**
 * Stands in for the counter in this context: every request to one of the site's count addresses is
 * answered here and kept, whole. The answer sets a cookie of the stand-in's own, to show that the
 * browser keeps none. Returns what it was sent, as it comes; a second call changes how it answers
 * and keeps the list.
 */
export async function standInForCounter(context: BrowserContext, answer: CounterAnswer = 'ok'): Promise<Counted[]> {
  let counted = countedIn.get(context);
  if (!counted) countedIn.set(context, (counted = []));
  const kept = counted;
  await context.unroute(toCountAddress);
  if (answer === 'none') return kept;
  await context.route(
    toCountAddress,
    whileOpen(context, async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      kept.push({
        method: request.method(),
        url: request.url(),
        address: url.origin + url.pathname,
        fields: Object.fromEntries(url.searchParams),
        headers: await request.allHeaders(),
        body: request.postData(),
      });
      if (answer === 'refused') return route.abort('connectionrefused');
      if (answer === 'hanging') return undefined;
      return route.fulfill({
        status: answer === 'ok' ? 200 : answer,
        contentType: 'text/plain',
        headers: { 'set-cookie': `${STAND_IN_COOKIE}=1; Path=/; Max-Age=3600; Secure; SameSite=None`, 'access-control-allow-origin': '*' },
        body: '',
      });
    }),
  );
  return kept;
}

/**
 * The names of use (`count.uses` in the config): what the site's own count address may be told of
 * what a visitor uses, each by a name. What follows is the suite's own reading of the list, from
 * the config and the cards. It is written out here and not taken from the kit's function for it,
 * so that a test holds the page to the config and not to itself.
 */
const usesOnRecord: Readonly<Record<string, unknown>> | undefined =
  countAt.visits !== '' && typeof game.count?.uses === 'object' && game.count.uses !== null && !Array.isArray(game.count.uses) ? (game.count.uses as Readonly<Record<string, unknown>>) : undefined;
/** Whether the site hands the count a list of what is used: only then is a name of use sent. */
export const countsUses = usesOnRecord !== undefined;
/** The kit's own fixed names, each sent by the control or the screen it names. */
export const KIT_USES = [
  'search-typed',
  'search-cleared',
  'filters-opened',
  'filter-group-opened',
  'filter-reset',
  'sort-changed',
  'card-opened',
  'card-step',
  'card-link-copied',
  'view-list',
  'view-card',
  'view-credits',
  'view-notfound',
  'list-empty',
  'error-app',
  'language-opened',
  'note-opened',
  'note-original',
  'note-correction',
] as const;
/** A member as a name says it: small letters, digits and hyphens. */
const saidAs = (member: string): string =>
  member
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const namesOfUse = (): { fixed: Set<string>; members: Map<string, Map<string, string>> } => {
  const fixed = new Set<string>();
  const members = new Map<string, Map<string, string>>();
  if (!usesOnRecord) return { fixed, members };
  const family = (key: string, prefix: string, line: unknown, has: readonly (readonly [raw: string, as: string])[]) => {
    const named = has.filter(([, as]) => as !== '' && (line === 'every' || (Array.isArray(line) && line.includes(as))));
    if (named.length > 0) members.set(key, new Map(named.map(([raw, as]) => [raw, `${prefix}-${as}`])));
  };
  const plain = (values: readonly string[]) => values.map((value) => [value, saidAs(value)] as const);
  for (const name of KIT_USES) fixed.add(name);
  // The kit's own three families: what a typed search came to, the theme, the kind of a link that leads away.
  family('search-typed', 'search-typed', 'every', plain(['text', 'nothing']));
  family('theme', 'theme', 'every', plain(['system', 'light', 'dark']));
  family('link-out', 'link-out', 'every', plain(['source', 'licence', 'site', 'notice', 'credit', 'credit-licence', 'record']));
  // The site's: its filters (the choice of sections among them), each with the values of its field.
  const ids = [...game.filters.map((filter) => filter.id), ...(game.sections ? [game.sections.id] : [])];
  const lines: Readonly<Record<string, unknown>> = usesOnRecord.filters === 'every' ? Object.fromEntries(ids.map((id) => [id, 'every'])) : ((usesOnRecord.filters ?? {}) as Readonly<Record<string, unknown>>);
  for (const [id, line] of Object.entries(lines)) {
    const filter = game.filters.find((one) => one.id === id);
    const field = game.fields[filter ? filter.field : (game.sections?.field ?? '')];
    const chips = filter === undefined || filter.kind === 'chips';
    fixed.add(`filter-${id}`);
    family(`filter-${id}`, `filter-${id}`, line, plain(chips && field && (field.kind === 'oneOf' || field.kind === 'manyOf') ? field.values : []));
  }
  family('sort-changed', 'sort', usesOnRecord.sorts, plain(game.sorts.map((sort) => sort.id)));
  family('view-card', 'view-card', usesOnRecord.cards, plain(cards.map((card) => card.id)));
  family('language-shown', 'language-shown', usesOnRecord.languages, plain(game.languages));
  family('language-picked', 'language-picked', usesOnRecord.languages, plain(game.languages));
  // A sister site by its folder on its host, or by the host where it has none.
  family(
    'link-more-search',
    'link-more-search',
    usesOnRecord.sites,
    game.site.otherSites.map((other) => {
      const url = new URL(other.url);
      return [other.url, saidAs(url.pathname.split('/').find((part) => part !== '') ?? url.hostname)] as const;
    }),
  );
  for (const name of (usesOnRecord.own ?? []) as readonly string[]) fixed.add(name);
  return { fixed, members };
};
const useNames = namesOfUse();
/**
 * The names the count is sent for one use: what a control hands the kit's door (`countEvent`), as
 * the config's list reads it. `usesFor('filters-opened')` is that name, `usesFor('filter-type',
 * 'tool')` the filter's name and the value's, `usesFor('language-shown', 'de')` the one name of the
 * language. Empty for what the list does not have, and in a site that hands the count no list.
 */
export function usesFor(name: string, member?: string): string[] {
  const which = member === undefined ? undefined : useNames.members.get(name)?.get(member);
  return [...(useNames.fixed.has(name) ? [name] : []), ...(which === undefined ? [] : [which])];
}
/** Every name of use the site can send. */
export const everyUse: readonly string[] = [...useNames.fixed, ...[...useNames.members.values()].flatMap((names) => [...names.values()])];
/** Whether a request the stand-in was sent is a name of use: an event at the site's own address. The visit there is none. */
export const isUse = (request: Counted): boolean => request.address === countAt.visits && request.fields.e === 'true';
/** The names of use the stand-in was sent, as they came. */
export const used = (counted: readonly Counted[]): string[] => counted.filter(isUse).map((request) => request.fields.p ?? '');

/** What a browser keeps: the cookies of every host, and for the page every name in a storage of its own. */
export async function keptInBrowser(page: Page): Promise<{ cookies: string[]; documentCookie: string; localStorage: string[]; sessionStorage: string[]; indexedDB: string[]; caches: string[]; workers: number }> {
  return {
    cookies: (await page.context().cookies()).map((cookie) => `${cookie.name} (${cookie.domain})`).sort(),
    ...(await page.evaluate(async () => ({
      documentCookie: document.cookie,
      localStorage: Object.keys(localStorage).sort(),
      sessionStorage: Object.keys(sessionStorage).sort(),
      indexedDB: (await indexedDB.databases()).map((database) => database.name ?? '').sort(),
      caches: (await caches.keys()).sort(),
      workers: (await navigator.serviceWorker.getRegistrations()).length,
    }))),
  };
}

export interface Watch {
  /** Everything that went wrong on the page. */
  readonly problems: string[];
  /**
   * What the stand-in for the counter was sent, as it comes: in a test that shows the build as the
   * published site (`test.use({ published: true })`). Always empty in every other test.
   */
  readonly counted: Counted[];
  /** Problems a test expects, such as the 404 of an unknown address. */
  allow(pattern: RegExp): void;
}

export const test = base.extend<{ watch: Watch; published: boolean }>({
  // Whether the test sees the build under the site's published address, with a stand-in for the
  // counter: for a test of the count without cookies. Every other test sees it on this machine,
  // where nothing is counted.
  published: [false, { option: true }],
  watch: [
    async ({ context, page, baseURL, published }, use) => {
      const problems: string[] = [];
      const allowed: RegExp[] = [];
      const origin = new URL(baseURL!).origin;
      await prepareContext(context);
      let counted: Counted[] = [];
      if (published) {
        await showBuildAt(context);
        counted = await standInForCounter(context);
      }
      // The page's own host: this machine, and in a test of the published site its host too.
      const own = (url: string) => new URL(url).origin === origin || (published && new URL(url).origin === game.site.origin);
      page.on('console', (message) => {
        if (message.type() !== 'error') return;
        const { url } = message.location();
        // A resource of another address that failed is named with it, so that a test can expect that one alone.
        problems.push(`console error: ${message.text()}${/^https?:/.test(url) && !own(url) ? ` (${url})` : ''}`);
      });
      page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
      page.on('requestfailed', (request) => {
        // A picture still loading when the test moves on to another page was not refused, only left behind.
        if (request.failure()?.errorText === 'net::ERR_ABORTED') return;
        problems.push(`failed request: ${request.url()}`);
      });
      page.on('response', (response) => {
        if (response.status() >= 400) problems.push(`HTTP ${response.status()}: ${response.url()}`);
      });
      page.on('request', (request) => {
        const url = request.url();
        // In a test of the published site a request to a count address is the stand-in's to answer.
        if (/^https?:/.test(url) && !own(url) && !(published && toCountAddress(new URL(url)))) problems.push(toAnotherHost(url));
      });

      await use({ problems, counted, allow: (pattern) => allowed.push(pattern) });

      expect(
        problems.filter((problem) => !allowed.some((pattern) => pattern.test(problem))),
        'console errors, failed requests, HTTP errors or requests to other hosts',
      ).toEqual([]);
      // Only the published site counts, and a test of it answers in the counter's place.
      if (!published) expect(cutOff(context).counter, 'requests to a counter from a build that is not the published site').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** How many cards the results bar says there are. */
export async function resultCount(page: Page): Promise<number> {
  return Number(await page.locator('[data-result-count]').getAttribute('data-result-count'));
}

export const firstCardId = (page: Page) => page.locator('.kit-grid__item').first().getAttribute('data-card-id');

/** On a phone the filters start folded away: this opens the panel, and leaves its groups as they are. */
export async function openFilterPanel(page: Page): Promise<void> {
  const panel = page.locator('#kit-filters');
  if (!(await panel.isVisible())) await page.locator('[aria-controls="kit-filters"]').click();
  await expect(panel).toBeVisible();
}

/** Opens the filters: the panel, and every group of filters in it that is closed. */
export async function openFilters(page: Page): Promise<void> {
  await openFilterPanel(page);
  const closed = page.locator('#kit-filters [data-group] > .kit-group__head > button[aria-expanded="false"]');
  for (let left = await closed.count(); left > 0; left--) await closed.first().click();
  await expect(closed).toHaveCount(0);
}

/**
 * Whether what the page offers can be had: each element of the selector that is shown is brought on
 * screen and asked for at its middle, and the ones where something else lies there are named:
 * nothing may lie over a control. The middle is that of the element's first line: a link that runs
 * over two lines has the middle of its box beside its words.
 */
export async function missedAtTheMiddle(page: Page, selector: string): Promise<{ tried: number; missed: string[] }> {
  return page.locator(selector).evaluateAll((elements) => {
    const name = (element: Element) => `<${element.tagName.toLowerCase()}${element.className && typeof element.className === 'string' ? ` class="${element.className}"` : ''}>`;
    const missed: string[] = [];
    let tried = 0;
    for (const element of elements) {
      const style = getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden' || element.getClientRects().length === 0) continue;
      element.scrollIntoView({ block: 'center', behavior: 'instant' });
      const box = element.getClientRects()[0]!;
      const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
      const hit = document.elementFromPoint(x, y);
      tried += 1;
      if (hit === null || !(hit === element || element.contains(hit))) {
        missed.push(`${name(element)} "${(element.textContent ?? '').trim().slice(0, 40)}" at ${Math.round(x)},${Math.round(y)}: ${hit ? name(hit) : 'nothing'} is there`);
      }
    }
    return { tried, missed };
  });
}

/**
 * Walks down the whole list, a screen at a time, and calls `visit` at every stop: at the top, and after
 * each scroll once the rows for the new position are drawn. Only the rows near the screen are in the page,
 * so this is how a test gets to see every card. Returns the number of stops.
 *
 * The walk ends when the last card of the list has been in the page. What stands under the list (the
 * footer, a part of the site's own) may be as tall as it likes: the walk does not go on into it.
 */
export async function walkList(page: Page, visit: () => Promise<void>): Promise<number> {
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.evaluate(() => window.scrollTo(0, 0));
  await frame();
  // A row a stop at the least; a list that needs more stops than it has cards is not being walked.
  const most = (await resultCount(page)) + 10;
  for (let stops = 1; ; stops++) {
    await visit();
    const { last, next, end, at } = await page.evaluate(() => {
      const items = [...document.querySelectorAll<HTMLElement>('.kit-grid__item')];
      // On to the first row that is not in the page yet.
      const bottom = Math.max(...items.map((item) => item.getBoundingClientRect().bottom));
      return {
        last: items.some((item) => item.getAttribute('aria-posinset') === item.getAttribute('aria-setsize')),
        next: Math.floor(window.scrollY + bottom - 80),
        end: document.documentElement.scrollHeight - window.innerHeight,
        at: Math.round(window.scrollY),
      };
    });
    if (last || at >= end - 1) return stops;
    if (next <= at || stops >= most) {
      throw new Error(`the walk down the list got stuck ${at} px down the page after ${stops} stops: no further card came into the page`);
    }
    await page.evaluate((y) => window.scrollTo(0, y), Math.min(next, end));
    // The rows for the new position are drawn a frame after the scroll.
    await frame();
  }
}

/**
 * Opens the address given and waits for the first cards: with no query the plain address, whatever the
 * site shows a browser there. A test that needs the list the tests work on opens it with `openList`.
 */
export async function openGrid(page: Page, query = ''): Promise<void> {
  await page.goto(basePath + query);
  await expect(page.locator('.kit-grid__item').first()).toBeVisible();
}

/**
 * Opens the list the tests work on and waits for the first cards: the plain address, or the address the
 * site names for it (`e2e.whole`). `more` asks more of that list: `openList(page, '?find=lantern')`.
 */
export async function openList(page: Page, more = ''): Promise<void> {
  await openGrid(page, listQuery(more));
}

/**
 * Picks a language the way a visitor does: the button in the header, then the language's row in the
 * list of all of them. For a site with more than one language.
 */
export async function pickLanguage(page: Page, language: string): Promise<void> {
  await page.locator('[data-language-button]').click();
  const row = page.locator(`dialog[data-languages] [data-languages-group="all"] a[data-language="${language}"]`);
  await row.scrollIntoViewIfNeeded();
  await row.click();
  await expect(page.locator('dialog[data-languages]')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('lang', language);
}

/**
 * The cards that hold more than their place in the grid gives them (`grid.cardHeight`), each named with
 * the pixels it lacks. The grid gives every card the same height. Text is cut with an ellipsis; anything
 * else that does not fit would be cut off without a sign.
 *
 * The whole list is walked, of every section, on this screen and on a screen for each card width at
 * which a card has the least room: the narrowest card, and every width from which `cardHeight` gives
 * less. Each in as many columns as this screen has, or in fewer when cards that wide do not come in that
 * many. With `language` (a site with more than one) the pages are opened in that language and looked at
 * once its card texts are in; without, as the page comes.
 */
export async function cardsTooTall(page: Page, language?: string): Promise<string[]> {
  const size = page.viewportSize()!;
  const walked = Object.keys(sections).filter((section) => sections[section]!.total > 0);
  const open = async (section: string) => {
    await openGrid(page, viewQuery(game, listView({ ...EMPTY_VIEW, section, ...(language === undefined ? {} : { lang: language }) })));
    // The card texts of a language come after the first draw.
    if (language !== undefined) await expect(page.locator(`.kit-page[data-card-texts="${language}"]`)).toHaveCount(1);
  };
  if (language === undefined) await openList(page);
  else await open(firstSection);
  const shown = (await page.locator('html').getAttribute('lang')) ?? game.languages[0]!;
  const listWidth = () => page.evaluate(() => document.getElementById('cards')!.clientWidth);
  const here = gridColumns(game.grid, await listWidth());
  const around = size.width - (await listWidth());

  const tooTall = new Map<string, string>();
  /** Walks down every list on a screen of this width and notes every card that holds more than its frame. */
  const look = async (width: number) => {
    for (const section of walked) {
      if (walked.length > 1) await open(section);
      await walkList(page, async () => {
        const over = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>('.kit-grid__item')].flatMap((item) => {
            // What the card holds against the room inside its frame.
            const card = item.querySelector<HTMLElement>('.kit-card');
            const extra = card ? card.scrollHeight - card.clientHeight : 0;
            return extra > 0 ? [[item.dataset.cardId ?? '', extra, Math.round(item.clientWidth)] as [string, number, number]] : [];
          }),
        );
        for (const [id, extra, cardWidth] of over) {
          tooTall.set(`${id}@${width}`, `${language === undefined ? '' : `${language}: `}${cardById(id).name}: ${extra} px too tall in a card ${cardWidth} px wide`);
        }
      });
    }
  };

  await look(size.width);
  for (const cardWidth of gridTightWidths(game.grid, shown)) {
    for (let columns = here.columns; columns >= 1; columns--) {
      const list = columns * cardWidth + (columns - 1) * GRID_GAP;
      if (gridColumns(game.grid, list).columns !== columns) continue; // one more column would fit
      let width = Math.max(320, list + around);
      await page.setViewportSize({ width, height: size.height });
      // The space beside the list may differ on that screen.
      const short = list - (await listWidth());
      if (short > 0) {
        width += short;
        await page.setViewportSize({ width, height: size.height });
      }
      if ((await listWidth()) < list) continue; // the page never gets that wide
      await look(width);
      break;
    }
  }
  await page.setViewportSize(size);
  return [...tooTall.values()];
}
