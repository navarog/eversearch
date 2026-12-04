/**
 * Puts the site's own parts into the page the kit draws: one place under the
 * kit's header, one above its footer. They do not stand in the places the
 * kit has for a site's parts (CLAUDE.md, "Three games in the kit's one
 * list"), so they are set beside the kit's elements once those exist, and
 * set back if the page is ever drawn anew. The kit never touches them: it
 * only moves and removes the elements it made itself.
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
 * the visitor left it, and the page it puts back has its parts above the
 * list and under it. What still changes after that is the kit's to deal
 * with: it holds a place in the list, a place above the first card and the
 * foot of the page while the page settles (docs/KIT.md, "put parts of the
 * site's own into the page"). e2e/everdell.spec.ts reloads from above the
 * first card and from the foot. Nothing here puts the page back; that would
 * work against the kit. Without cards on the page (the credits, an empty
 * answer) the watcher sets the places a moment later.
 */
export function ensurePlaced(): void {
  if (!top.isConnected || !about.isConnected) place();
}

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
