/**
 * Puts the site's own parts into the page the kit draws: one place under the
 * kit's header, one above its footer. The kit's page has no slot for them, so
 * they are set beside the kit's elements once those exist, and set back if
 * the page is ever drawn anew. The kit never touches them: it only moves and
 * removes the elements it made itself.
 *
 * The pictures of the page's decoration go to the style sheet as custom
 * properties (theme.css uses them where they are set, and nothing where not).
 */
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import art from './art.json';
import { game } from './config.ts';
import { Site } from './Site.tsx';

const top = document.createElement('div');
top.id = 'es-top';
const about = document.createElement('div');
about.id = 'es-about';

/** Sets the two places beside the kit's header and footer. True once both are there. */
function place(): boolean {
  const header = document.querySelector('.kit-page > .kit-header');
  const footer = document.querySelector('.kit-page > .kit-footer');
  if (header && top.previousElementSibling !== header) header.after(top);
  if (footer && about.nextElementSibling !== footer) footer.before(about);
  return Boolean(header && footer);
}

/**
 * Called by the first cards as they enter the page (a layout effect of
 * CardFace), which is the one moment this site's code runs inside the kit's
 * drawing: the places are then set before the kit puts the page back where
 * the visitor left it. The kit holds a place in the list while the page above
 * it still changes. It does not hold a place above the first card, which it
 * keeps as a distance from the top of the page, nor the foot of the page on a
 * wide screen, where it puts the page back while the list is still one column
 * wide. With the parts set a moment later, by the watcher below, a reload
 * from such a place comes back 116 to 240 px off: about as far as the parts
 * above the list are tall. e2e/everdell.spec.ts reloads from both places.
 * Nothing here puts the page back; that would work against the kit. Without
 * cards on the page (the credits, an empty answer) the watcher sets the
 * places a moment later.
 */
export function ensurePlaced(): void {
  if (!top.isConnected || !about.isConnected) place();
}

/**
 * A link that leaves the site names only the host it came from, never the page.
 *
 * A browser tells the page a link leads to where the visitor came from. To another host it gives the host
 * alone, and older browsers the whole address. To a page of the same host it always gives the whole
 * address, and the owner's other card searches are on this host (`navarog.github.io/wingsearch/`). The
 * address here holds what the visitor looked for (`?q=…`, the game, the filters), and those sites count
 * visits: their counter is sent the page a visitor came from. So every link that leads out of the site
 * gets `referrerpolicy="origin"`, which makes that `https://navarog.github.io/` and no more.
 *
 * The kit draws these links (the row "More card searches", the notice, the credits) and a site has no say
 * in how. So they are marked as they enter the page: at once for what is there, and by a watcher for what
 * is drawn later. A link is in the page before anyone can use it, and the watcher runs before the browser
 * takes the next click or key. e2e/everdell.spec.ts follows such a link under the site's live name and
 * reads what arrives.
 */
function leavesTheSite(link: HTMLAnchorElement): boolean {
  if (link.protocol !== 'https:' && link.protocol !== 'http:') return false;
  return link.origin !== location.origin || !link.pathname.startsWith(game.site.basePath);
}
function nameTheHostOnly(): void {
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[href]:not([referrerpolicy])')) {
    if (leavesTheSite(link)) link.referrerPolicy = 'origin';
  }
}
nameTheHostOnly();
new MutationObserver(nameTheHostOnly).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });

const root = document.getElementById('root');
if (root) {
  // Drawn at once, so the parts have their height when they enter the page.
  const site = createRoot(document.createElement('div'));
  flushSync(() => site.render(createElement(Site, { top, about })));
  // The kit's page appears with its first drawing; from then on only its own children change.
  // The list and the empty state take each other's place as children of the kit's <main>. One watcher, on
  // the <main> of the moment, until the empty state has been seen once: its picture is asked for then.
  let watched: Element | null = null;
  const empty = new MutationObserver(() => lookForEmpty());
  function lookForEmpty(): void {
    if (!watched?.querySelector(':scope > [data-empty]')) return;
    ask('empty');
    empty.disconnect();
  }
  const watch = new MutationObserver(() => {
    if (!place()) return;
    watch.disconnect();
    watch.observe(document.querySelector('.kit-page')!, { childList: true });
    const main = document.querySelector('.kit-page > .kit-main');
    if (!main || main === watched || asked.has('empty')) return;
    empty.disconnect();
    watched = main;
    empty.observe(main, { childList: true });
    lookForEmpty();
  });
  watch.observe(root, { childList: true, subtree: true });
}

// The pictures the style sheet draws (the header's, the empty state's). One is named to it once it has
// loaded, so a picture that cannot be loaded leaves no gap. The header's is asked for at once; the empty
// state's when a search first comes back empty, since most visits never see it.
const slots: Readonly<Record<string, { readonly file: string } | undefined>> = art.slots;
const asked = new Set<string>();
const loaded = new Set<string>();
function ask(slot: string): void {
  const picture = slots[slot];
  if (!picture || asked.has(slot)) return;
  asked.add(slot);
  const address = `${game.site.basePath}art/${picture.file}`;
  const probe = new Image();
  probe.addEventListener('load', () => {
    loaded.add(slot);
    document.documentElement.style.setProperty(`--es-art-${slot}`, `url("${address}")`);
    document.documentElement.dataset.esArt = [...loaded].join(' ');
  });
  probe.src = address;
}
ask('header');
// Without a header picture the site has no icon either (npm run art:site -- --none): the header then
// shows the name alone, and no empty place before it.
if (!slots.header) document.documentElement.dataset.esMark = 'none';
