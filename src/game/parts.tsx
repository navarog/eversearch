/**
 * The site's own parts in the kit's places (docs/KIT.md, "put parts of the site's own into the page").
 *
 * A picture that a model made may be shown here when its record says so and the page says so
 * (CLAUDE.md, "What may be shown"). These two parts are the page saying so, in one sentence
 * (`es.info.sentence`):
 *   - above the search box, a round button with the letter i. It opens the sentence and the way to
 *     the credits, where the record is;
 *   - in the footer of every page, the same sentence, word for word.
 * e2e/theme.spec.ts opens and closes the button with the keyboard and compares the two.
 *
 * The parts under the header (the games, "works with", the note on what is missing) and the list of
 * the publisher's documents are not here: they stand beside the kit's page (Site.tsx, mount.ts).
 */
import { useEffect, useId, useRef, useState } from 'react';
import { useKit, type Parts } from '../kit/app/context.tsx';
import { useInAppLink } from '../kit/ui/Chrome.tsx';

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

/** The line in the footer: the sentence the button opens. Its mark is drawn by the style sheet, a letter in a ring. */
function AiMade() {
  const { t } = useKit();
  return (
    <p className="es-ai" data-ai-made>
      {t('es.info.sentence')}
    </p>
  );
}

/** The site's own lines in the footer of every page, one under the other. */
function Foot() {
  return (
    <div className="es-foot-lines">
      <AiMade />
    </div>
  );
}

export const parts: Parts = {
  aboveSearch: Info,
  footer: Foot,
};
