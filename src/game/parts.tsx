/**
 * The site's parts that stand in the kit's places for a site's own (docs/KIT.md, "put parts of the
 * site's own into the page"):
 *
 *   aboveSearch   a round button with the letter i. It opens the sentence about what a model made
 *                 (`es.info.sentence`) and the way to the credits, where the record is
 *   footer        the site's lines in the kit's footer, between the row of the other card searches
 *                 and the row of links: the line for the publisher, then the same sentence about
 *                 what a model made, word for word
 *
 * A picture that a model made may be shown here when its record says so and the page says so
 * (CLAUDE.md, "What may be shown"). The button and the footer's second line are the page saying so,
 * and the drawings show where that line is and nowhere else (`AiMade` below): the trees and the sprig
 * in the page, and the sprig on a tile in the browser's tab. The kit's script draws the parts: a page
 * as the build wrote it, which a visitor without scripts reads, has no place for one, so it has
 * neither line and no drawing, in the page or in the tab. e2e/theme.spec.ts opens and closes the
 * button with the keyboard, compares the two sentences and reads the pages without scripts.
 *
 * The kit draws such a part in its own tree, with the page it belongs to, and hands it its texts
 * (`useKit`). So nothing here places a part, shows or hides one by the address or listens for the
 * address, as the parts beside the kit's page have to (Site.tsx, mount.ts, bridge.ts): the games,
 * "Reset", "works with", the note on what is missing and the list of the publisher's documents.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useKit, type Parts } from '../kit/app/context.tsx';
import { noticeParagraphs } from '../kit/core/text.ts';
import { useInAppLink } from '../kit/ui/Chrome.tsx';
// The icon of the browser's tab: a drawing of the record (data/drawn.json), served under a name of the build's.
import tabIcon from './drawn/icon.svg';

/**
 * The button and what it opens. A press opens and closes it. Esc closes it and the focus is on the
 * button again; a press beside it, or the focus going on past it, closes it and leaves the focus
 * where the visitor put it. The place has no `tabindex` and moves nothing on the page.
 */
function Info() {
  const { t } = useKit();
  const link = useInAppLink();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const about = useId();

  useEffect(() => {
    if (!open) return;
    const elsewhere = (event: Event) => {
      if (event.target instanceof Node && !box.current?.contains(event.target)) setOpen(false);
    };
    // While it is open the focus is on the button or in what it opened: Esc is meant for it.
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', elsewhere);
    document.addEventListener('focusin', elsewhere);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', elsewhere);
      document.removeEventListener('focusin', elsewhere);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div className="es-info" data-info ref={box}>
      <button type="button" className="es-info__button" ref={button} aria-label={t('es.info.title')} aria-expanded={open} aria-controls={about} onClick={() => setOpen(!open)}>
        <span aria-hidden="true">i</span>
      </button>
      <div className="es-info__about" id={about} hidden={!open} data-info-about>
        <h2>{t('es.info.title')}</h2>
        <p data-ai-made>{t('es.info.sentence')}</p>
        <p>
          <a {...link({ name: 'credits' })}>{t('footer.credits')}</a>
        </p>
      </div>
    </div>
  );
}

/**
 * A line of the footer: a text of the table as one paragraph, in the footer's own type. Words in
 * square brackets with an address behind them are a link, as in the notice, and a plain one as the
 * kit's own are: what the page it leads to is told is the kit's to say (docs/KIT.md, "know what a
 * link tells the next page").
 */
function FootLine({ name, text }: { name: string; text: string }) {
  return (
    <p className="es-foot" data-foot={name}>
      {noticeParagraphs(text)
        .flat()
        .map((piece, at) =>
          piece.href ? (
            // The pieces of one text, in its order: nothing to tell them apart by but their place.
            // oxlint-disable-next-line react/no-array-index-key
            <a key={at} href={piece.href}>
              {piece.text}
            </a>
          ) : (
            piece.text
          ),
        )}
    </p>
  );
}

/**
 * The line about what a model made: the sentence the button opens. Its mark is drawn by the style
 * sheet, a letter in a ring.
 *
 * While the line is in the page, the page says what a model made, and the line marks the page's root
 * for it. The style sheet names the drawings for a marked root only (theme.css, `data-es-ai-said`):
 * no drawing shows on a page that does not have the sentence. The mark is set before the page is
 * painted, so the drawings and the line come together.
 *
 * The icon in the browser's tab is a drawing too, and comes the same way. Every page names
 * `favicon.svg` in its head, which the kit writes: an empty file. While the line is in the page it
 * names the sprig on a tile in its place, and the empty file again when it goes.
 */
function AiMade() {
  const { t } = useKit();
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.esAiSaid = '';
    return () => {
      delete root.dataset.esAiSaid;
    };
  }, []);
  useLayoutEffect(() => {
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    const plain = icon?.getAttribute('href');
    if (!icon || !plain) return undefined;
    icon.setAttribute('href', tabIcon);
    return () => icon.setAttribute('href', plain);
  }, []);
  return (
    <p className="es-foot es-ai" data-foot="ai-made" data-ai-made>
      {t('es.info.sentence')}
    </p>
  );
}

/** The site's lines in the footer, in their order. Another line is another `FootLine` here. */
function Foot() {
  const { t } = useKit();
  return (
    <>
      <FootLine name="take-down" text={t('es.foot.takedown')} />
      <AiMade />
    </>
  );
}

export const parts: Parts = {
  aboveSearch: Info,
  footer: Foot,
};
