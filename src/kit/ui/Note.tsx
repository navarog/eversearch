/**
 * The note under a card whose texts are not all the printed edition's, as a part a site takes as it
 * is: `note: TextsNote` in `src/game/parts.tsx`.
 *
 * One mark under the card, and no banner. Its panel names each text of the card that is not the
 * printed edition's: the text's label, what the site's file says it is from, and a button to suggest
 * a better wording of that text. Then one sentence, and where the card has printed texts as well,
 * that the others are those. While the panel is open the texts it names are tinted on the card. One
 * button shows those texts in the first language, in place, and the printed ones stay. A card whose
 * texts are all the printed edition's has no mark.
 *
 * The panel is always in the page and only hidden, so the button is described by it. It opens under
 * a mouse (and stays a moment after the mouse has left), on focus from the keyboard, and is pinned
 * by a click or a tap. Esc closes it and not the card, with the focus kept on the button; so do a
 * press anywhere else, the focus leaving, and the button again. A mouse that only passes over the
 * mark moves nothing that stands above the panel, so the mark stays under it: where the panel stands
 * in the page, the card's details keep their top edge and grow downwards, and they scroll to a panel
 * that reaches under the window's foot for a press and for the keyboard, never for the mouse alone.
 *
 * A correction is a button, never a link: its press puts the address of a new issue together and
 * opens it in a new tab. No element of the page holds that address, and the page itself sends
 * nothing.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useKit, type NotePartProps } from '../app/context.tsx';
import { countEvent } from '../app/count.ts';
import type { TranslatedText } from '../core/i18n.ts';
import { correctionAddress, noteRows } from '../core/note.ts';
import { Icon } from './CardParts.tsx';

/** How long the panel stays once the mouse has left it, in milliseconds. */
const LINGER = 200;
/** The room between the mark and the panel, and between the panel and the window's edge, in pixels. */
const GAP = 4;
const EDGE = 8;

/** The site's part `note`: nothing for a card with no text to name, and a note of its own for every other card. */
export function TextsNote(props: NotePartProps) {
  const { game } = useKit();
  const { rows, printed } = useMemo(() => noteRows(props.texts, game.note?.printed), [props.texts, game]);
  if (rows.length === 0) return null;
  // What was open on one card is not open on the next.
  return <Note key={props.card.id} rows={rows} printed={printed} {...props} />;
}

function Note({ card, original, language, rows, printed, inOriginal, showOriginal, marked, mark }: NotePartProps & { rows: readonly TranslatedText[]; printed: boolean }) {
  const { game, t, first: inFirst } = useKit();
  // Closed, or open: over what stands under the card, or in the page under the mark (`placed`).
  const [open, setOpen] = useState<'over' | 'in' | null>(null);
  const pinned = useRef(false);
  // The focus put back on the button by Esc opens nothing.
  const quiet = useRef(false);
  // A press that began outside the note and is not let go yet.
  const elsewhere = useRef(false);
  // Whether the card's details go to a panel that stands in the page: for a press and for the keyboard.
  const bring = useRef(false);
  const linger = useRef<number | undefined>(undefined);
  // The card's details while they are held by their top edge (`hold`).
  const held = useRef<HTMLElement | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const fields = rows.map((row) => row.field);
  const first = t(`language.${game.languages[0]}`);
  const corrections = game.note?.corrections;
  const rtl = t.dir === 'rtl';

  /** Puts the panel under the mark, its far edge on the line's, as it lies over the page. Says how far its foot is from the window's. */
  const place = (): number => {
    const line = root.current;
    const box = panel.current;
    if (!line || !box) return -1;
    const edge = line.getBoundingClientRect();
    box.style.setProperty('--kit-note-width', `${Math.floor(edge.width)}px`);
    box.style.setProperty('--kit-note-top', `${Math.round(edge.bottom + GAP)}px`);
    // The far edge is measured from where the panel itself stands with no distance at all (ui/Languages.tsx).
    box.style.setProperty('--kit-note-end', '0px');
    const lies = box.getBoundingClientRect();
    box.style.setProperty('--kit-note-end', `${Math.max(0, Math.round(rtl ? edge.left - lies.left : lies.right - edge.right))}px`);
    return window.innerHeight - EDGE - (edge.bottom + GAP + lies.height);
  };
  /**
   * Where the open panel stands. Over what is under the card where the window has the room below
   * the mark: nothing moves, and no text of the card is covered. Where it has not, in the page
   * under the mark: the card's details grow by it and scroll to it.
   */
  const placed = (): 'over' | 'in' => (place() >= 0 ? 'over' : 'in');
  /**
   * The card's details keep their top edge while the panel stands in them, and grow downwards as far
   * as the window's foot (styles/many.css). Details that stand in the window's middle would move up
   * by half the panel otherwise, and the mark would leave the mouse that opened the note.
   */
  const hold = (on: boolean) => {
    const details = on ? root.current?.closest('dialog') : held.current;
    if (!details) return;
    details.removeAttribute('data-note-held');
    details.style.removeProperty('--kit-note-held');
    held.current = null;
    if (!on) return;
    details.style.setProperty('--kit-note-held', `${Math.max(0, details.getBoundingClientRect().top)}px`);
    details.setAttribute('data-note-held', '');
    held.current = details;
  };
  const show = (on: boolean, asked = false) => {
    window.clearTimeout(linger.current);
    if (!on) {
      pinned.current = false;
      setOpen(null);
    } else if (root.current?.dataset.note === 'closed') {
      bring.current = asked;
      const where = placed();
      if (where === 'in') hold(true);
      setOpen(where);
    } else if (asked && root.current?.dataset.note === 'in') {
      // Open under the mouse already, and now asked for.
      panel.current?.scrollIntoView({ block: 'nearest' });
    }
  };

  // What the card's details hand over is new with every draw, and so is what is made of it here:
  // the effects below read the latest, and run when the panel opens or closes.
  const latest = useRef({ mark, marked, fields, place, hold });
  useEffect(() => {
    latest.current = { mark, marked, fields, place, hold };
  });

  // The texts the panel names are tinted while it is open.
  const isOpen = open !== null;
  useEffect(() => {
    const now = latest.current;
    if (isOpen) now.mark(now.fields);
    else if (now.marked.length > 0) now.mark([]);
  }, [isOpen]);

  useLayoutEffect(() => {
    if (open !== 'in') latest.current.hold(false);
    else if (bring.current) panel.current?.scrollIntoView({ block: 'nearest' });
  }, [open]);
  // The card's details are let go with the note, too: on the way to the next card.
  useLayoutEffect(() => () => latest.current.hold(false), []);

  useEffect(() => {
    if (!open) return;
    // A press anywhere else closes it: once the press is let go. (At its beginning the panel would
    // go, the card's details would move where the panel stood in the page, and a button that was
    // pressed would no longer be under the finger when it is let go. And a finger that scrolls the
    // card's details lets nothing go.)
    const pressed = (event: PointerEvent) => {
      elsewhere.current = !(event.target instanceof Node && root.current?.contains(event.target));
    };
    const letGo = () => {
      if (!elsewhere.current) return;
      elsewhere.current = false;
      window.clearTimeout(linger.current);
      pinned.current = false;
      setOpen(null);
    };
    const given = () => {
      elsewhere.current = false;
    };
    // Over the page it follows its mark when the card's details scroll or the window changes.
    const follow = () => {
      if (open === 'over') latest.current.place();
    };
    // In the page the card's details are held where another window has them.
    const again = () => {
      follow();
      if (open === 'in') latest.current.hold(true);
    };
    document.addEventListener('pointerdown', pressed, true);
    document.addEventListener('pointerup', letGo, true);
    document.addEventListener('pointercancel', given, true);
    document.addEventListener('scroll', follow, true);
    window.addEventListener('resize', again);
    return () => {
      document.removeEventListener('pointerdown', pressed, true);
      document.removeEventListener('pointerup', letGo, true);
      document.removeEventListener('pointercancel', given, true);
      document.removeEventListener('scroll', follow, true);
      elsewhere.current = false;
      window.removeEventListener('resize', again);
    };
  }, [open]);
  useEffect(() => () => window.clearTimeout(linger.current), []);

  const labelOf = (field: string) => (t.has(`field.${field}`) ? t(`field.${field}`) : field);
  const fromOf = (row: TranslatedText) => (row.from !== undefined && t.has(`note.from.${row.from}`) ? t(`note.from.${row.from}`) : t('note.from'));
  const correct = (field: string) => {
    if (!corrections) return;
    // For whoever reads the issue: the card's name and the text's label as the first language has them.
    const label = inFirst.has(`field.${field}`) ? inFirst(`field.${field}`) : field;
    const address = correctionAddress(corrections, { language, card: card.id, name: String(original.name), field: label, current: String(card[field] ?? '') });
    window.open(address, '_blank', 'noopener');
  };

  return (
    // The panel is no control: these are the mouse over the note, the focus leaving it, and Esc inside it.
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      ref={root}
      className="kit-note"
      data-note={open ?? 'closed'}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') show(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== 'mouse' || pinned.current) return;
        window.clearTimeout(linger.current);
        linger.current = window.setTimeout(() => show(false), LINGER);
      }}
      onBlur={(event) => {
        // The focus left the note. (A window that loses the focus takes it from the note too: it is back
        // with the window. And a press elsewhere takes the focus as it begins: the note goes when it is let go.)
        if (!event.currentTarget.contains(event.relatedTarget) && document.hasFocus() && !elsewhere.current) show(false);
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        // The note closes, and the card's details stay: Esc ends here.
        event.preventDefault();
        event.stopPropagation();
        show(false);
        quiet.current = true;
        button.current?.focus();
        quiet.current = false;
      }}
    >
      <button
        ref={button}
        type="button"
        className="kit-note__button"
        aria-label={t('note.label')}
        aria-expanded={open !== null}
        aria-controls={id}
        aria-describedby={id}
        onFocus={(event) => {
          if (!quiet.current && event.currentTarget.matches(':focus-visible')) show(true, true);
        }}
        onClick={() => {
          const pin = !pinned.current;
          if (KIT_COUNT && pin) countEvent('note-opened');
          show(pin, true);
          pinned.current = pin;
        }}
      >
        <span className={game.marks?.note ? 'kit-note__mark' : 'kit-note__mark kit-note__mark--letter'} aria-hidden="true">
          {game.marks?.note ? <Icon token={game.marks.note} /> : 'i'}
        </span>
      </button>
      {/* No role and no label of its own: a label would be all the button is described by, in place of the panel's words. */}
      <div ref={panel} id={id} className="kit-note__panel">
        <p className="kit-note__title">{t('note.label')}</p>
        <ul className="kit-note__rows">
          {rows.map((row) => (
            <li key={row.field} data-note-row={row.field}>
              <span className="kit-note__what">{t('note.row', { label: labelOf(row.field), from: fromOf(row) })}</span>
              {corrections ? (
                <button type="button" className="kit-note__action" data-note-correct={row.field} aria-label={t('note.correct.for', { label: labelOf(row.field) })} onClick={() => (KIT_COUNT && countEvent('note-correction'), correct(row.field))}>
                  {t('note.correct')}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
        <p>{t('note.sentence', { language: first })}</p>
        {printed ? <p className="kit-note__rest">{t('note.printed')}</p> : null}
        <button type="button" className="kit-note__action" data-note-original={inOriginal.length > 0 ? 'shown' : 'hidden'} onClick={() => (KIT_COUNT && inOriginal.length === 0 && countEvent('note-original'), showOriginal(inOriginal.length > 0 ? [] : fields))}>
          {inOriginal.length > 0 ? t('note.original.hide', { language: first }) : t('note.original.show', { language: first })}
        </button>
      </div>
    </div>
  );
}
