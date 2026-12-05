/**
 * Puts the site's own parts into the page the kit draws: one place under the
 * kit's header, one above its footer. They do not stand in the places the
 * kit has for a site's parts (CLAUDE.md, "Three games in the kit's one
 * list"), so they are set beside the kit's elements once those exist, and
 * set back if the page is ever drawn anew. The kit never touches them: it
 * only moves and removes the elements it made itself.
 */
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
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
  const watch = new MutationObserver(() => {
    if (!place()) return;
    watch.disconnect();
    watch.observe(document.querySelector('.kit-page')!, { childList: true });
  });
  watch.observe(root, { childList: true, subtree: true });
}
