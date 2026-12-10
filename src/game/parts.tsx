/**
 * The site's parts that stand in the kit's places for a site's own (docs/KIT.md, "put parts of the
 * site's own into the page"):
 *
 *   aboveSearch   a round button with the letter i. It opens the sentence about what a model made
 *                 (`es.info.sentence`) and the way to the credits, where the record is
 *   footer        the site's line in the kit's footer, between the row of the other card searches
 *                 and the row of links: the line for the publisher
 *   belowList     under a list that shows a value from players' card lists: what the asterisk after
 *                 such a value stands for, as the link to what the credits page says of the lists
 *   note          under an opened card, while the page is in another language than the first: the
 *                 kit's own note on which of the card's texts are not the printed edition's, with a
 *                 button to suggest a better wording of each (`note` in config.ts). A site in one
 *                 language is built without it
 *
 * The site shows pictures that a model made on its owner's ruling, each on the record, and says so
 * (CLAUDE.md, "What may be shown"). The kit says it in its notice, in the footer and at the end of
 * every page written at build time: the text `footer.model`, which is the button's sentence word for
 * word. The trees and the sprig stand on the page the script draws: the part in the footer marks the
 * page's body while it is there (`Foot` below), and theme.css names the two for a marked body. A page
 * as the build wrote it has no place for a part, so it has neither. e2e/theme.spec.ts opens and
 * closes the button with the keyboard, compares the two sentences and reads the pages without
 * scripts.
 *
 * The kit draws such a part in its own tree, with the page it belongs to, and hands it its texts
 * (`useKit`). So nothing here places a part, shows or hides one by the address or listens for the
 * address, as the parts beside the kit's page have to (Site.tsx, mount.ts, bridge.ts): the games,
 * "Reset", "works with", the note on what is missing and the list of the publisher's documents.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useKit, type ListPartProps, type Parts } from '../kit/app/context.tsx';
import { noticeParagraphs } from '../kit/core/text.ts';
import { useInAppLink } from '../kit/ui/Chrome.tsx';
import { TextsNote } from '../kit/ui/Note.tsx';
import { starredInList } from './players.ts';
import { toPlayersLists } from './Site.tsx';
import { tell, telling, type OwnUse } from './tell.ts';

/**
 * The button and what it opens. A press opens and closes it. Esc closes it and the focus is on the
 * button again; a press beside it, or the focus going on past it, closes it and leaves the focus
 * where the visitor put it. The place has no `tabindex` and moves nothing on the page.
 */
function Info() {
  const { t, sources } = useKit();
  // While the cards' own art is shown (the build leaves its entries out otherwise), the button says what it is.
  const shown = sources.some((entry) => entry.ground !== undefined);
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
      <button type="button" className="es-info__button" ref={button} aria-label={t('es.info.title')} aria-expanded={open} aria-controls={about} onClick={() => (open || tell('info-opened'), setOpen(!open))}>
        <span aria-hidden="true">i</span>
      </button>
      <div className="es-info__about" id={about} hidden={!open} data-info-about>
        <h2>{t('es.info.title')}</h2>
        <p data-ai-made>{t('es.info.sentence')}</p>
        {shown ? <p data-art-said>{t('es.info.art')}</p> : null}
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
 * link tells the next page"). A click on a link of the line is told to the count by the name the
 * line is given for it (`tells`; tell.ts).
 */
function FootLine({ name, text, tells }: { name: string; text: string; tells: OwnUse }) {
  return (
    <p className="es-foot" data-foot={name}>
      {noticeParagraphs(text)
        .flat()
        .map((piece, at) =>
          piece.href ? (
            // The pieces of one text, in its order: nothing to tell them apart by but their place.
            // oxlint-disable-next-line react/no-array-index-key
            <a key={at} href={piece.href} {...telling(tells)}>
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
 * The site's line in the footer. Another line is another `FootLine` here.
 *
 * While the footer is in the page, the page is one the kit's script has drawn, with the kit's notice
 * in it. The part marks the page's body for that (`data-es-ai-said`), and the style sheet names the
 * trees and the sprig for a marked body only (theme.css). The mark is set before the page is painted,
 * so the drawings and the footer come together.
 */
function Foot() {
  const { t } = useKit();
  useLayoutEffect(() => {
    const body = document.body;
    body.dataset.esAiSaid = '';
    return () => {
      delete body.dataset.esAiSaid;
    };
  }, []);
  return <FootLine name="take-down" text={t('es.foot.takedown')} tells="link-say-so" />;
}

/**
 * The line under a list: what the asterisk after a value stands for. In a card of the list the mark of
 * a value from players' card lists is an asterisk (CardFace.tsx), and nothing in a card can say more to
 * a pointer or a finger: the link that opens the card lies over the whole of it. So the list says it
 * once, under its last row: the asterisk and the mark's words, as the link to what the credits page
 * says of the lists. It is drawn while the list on screen holds a card with such a value and at no
 * other time: a list of the base game has no asterisk and no line. A screen reader is told the words
 * with each value and reads the link by its words alone.
 */
function Starred({ cards }: ListPartProps) {
  const { t } = useKit();
  if (!cards.some((card) => starredInList(card.id))) return null;
  return (
    <p className="es-starred" data-players-starred>
      <a {...toPlayersLists()}>
        <span>
          <span aria-hidden="true">* </span>
          {t('es.players.mark')}
        </span>
      </a>
    </p>
  );
}

export const parts: Parts = {
  aboveSearch: Info,
  footer: Foot,
  belowList: Starred,
  note: TextsNote,
};
