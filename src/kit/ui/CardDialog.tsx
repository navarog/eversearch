/**
 * A card's details, in a dialog with its own address. The browser's own
 * <dialog> gives the focus trap and Esc; Back closes it because opening it
 * added a history entry; focus goes back to where it came from.
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { CardTextsContext, CardTitleIdContext, useKit, type CardTexts } from '../app/context.tsx';
import { countEvent } from '../app/count.ts';
import type { AnyCard } from '../core/define.ts';
import { placeHref } from '../core/url.ts';
import type { ViewState } from '../core/view.ts';
import { useClickBeside } from './beside.ts';
import { Part } from './Parts.tsx';

interface CardDialogProps {
  card: AnyCard;
  /** The cards of the current view, for "previous" and "next". */
  list: readonly AnyCard[];
  view: ViewState;
}

export function CardDialog({ card, list, view }: CardDialogProps) {
  const { game, t, language, store, slugOf, originalOf, translated, CardFace, parts } = useKit();
  const dialog = useRef<HTMLDialogElement>(null);
  const beside = useClickBeside(dialog, () => store.closeCard());
  const titleId = useId();
  const [copied, setCopied] = useState(false);
  // What the site's note asked for, about the card it was asked for: another card starts without,
  // and so does this one when the visitor comes back to it. (A site in one language has no note:
  // nothing is ever asked there.)
  const [note, setNote] = useState<{ readonly id: string; readonly inOriginal: readonly string[]; readonly marked: readonly string[] }>({ id: card.id, inOriginal: [], marked: [] });
  if (KIT_MANY && note.id !== card.id) setNote({ id: card.id, inOriginal: [], marked: [] });
  const { inOriginal, marked } = note.id === card.id ? note : { inOriginal: [], marked: [] };
  const original = originalOf.get(card.id) ?? card;
  // The card with the texts the note asked for in the first language: each says so itself (ui/CardParts.tsx).
  const shown = useMemo(
    () => (inOriginal.length === 0 ? card : { ...card, ...Object.fromEntries(inOriginal.filter((field) => game.fields[field]?.kind === 'text' && field in original).map((field) => [field, original[field]])) }),
    [card, original, inOriginal, game],
  );
  const texts = useMemo<CardTexts>(() => ({ card: shown, marked }), [shown, marked]);

  useEffect(() => {
    const element = dialog.current!;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    element.showModal();
    document.documentElement.classList.add('kit-modal-open');
    return () => {
      element.close();
      document.documentElement.classList.remove('kit-modal-open');
      // Back to the card last shown, where it sits in the grid; if that row
      // is not on screen, to whatever opened the dialog.
      const inGrid = document.querySelector<HTMLElement>(
        `.kit-grid__item[data-card-id="${CSS.escape(element.dataset.cardId ?? '')}"] a`,
      );
      const target = inGrid ?? (opener && opener.isConnected && opener !== document.body ? opener : null);
      target?.focus({ preventScroll: true });
    };
  }, []);

  const position = list.findIndex((other) => other.id === card.id);
  const previous = position > 0 ? list[position - 1] : undefined;
  const next = position >= 0 && position < list.length - 1 ? list[position + 1] : undefined;
  const step = (to: AnyCard | undefined) => {
    if (!to) return;
    if (KIT_COUNT) countEvent('card-step');
    setCopied(false);
    // Stepping rewrites the entry: one Back still closes the details.
    store.go({ name: 'card', slug: slugOf.get(to.id)! }, view, 'replace');
  };

  const copy = async () => {
    const href = placeHref(game, { name: 'card', slug: slugOf.get(card.id)! });
    try {
      await navigator.clipboard.writeText(new URL(href, location.origin).href);
      if (KIT_COUNT) countEvent('card-link-copied');
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    // A dialog is where Esc, arrow keys and a click on the backdrop belong.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={dialog}
      className="kit-dialog"
      aria-labelledby={titleId}
      data-card-id={card.id}
      onCancel={(event) => {
        // Esc: close through the store, so the address follows.
        event.preventDefault();
        store.closeCard();
      }}
      // A click on the dimmed page around the dialog closes it.
      onPointerDown={beside.onPointerDown}
      onClick={beside.onClick}
      onKeyDown={(event) => {
        // Plain arrows only: Alt+Left is the browser's Back, and must stay just that.
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        // The arrow that points the way the list is read leads on: the left one in a language written from right to left.
        const [back, on] = t.dir === 'rtl' ? ['ArrowRight', 'ArrowLeft'] : ['ArrowLeft', 'ArrowRight'];
        if (event.key === back) step(previous);
        else if (event.key === on) step(next);
      }}
    >
      <div className="kit-dialog__bar">
        <button type="button" className="kit-button" onClick={() => store.closeCard()}>
          <span aria-hidden="true">✕</span> {t('dialog.close')}
        </button>
        <div className="kit-dialog__steps">
          <button
            type="button"
            className="kit-button kit-button--icon"
            aria-label={t('dialog.previous')}
            disabled={!previous}
            onClick={() => step(previous)}
          >
            <span aria-hidden="true">‹</span>
          </button>
          {position >= 0 ? (
            <span className="kit-dialog__position">{t('dialog.position', { index: position + 1, count: list.length })}</span>
          ) : null}
          <button
            type="button"
            className="kit-button kit-button--icon"
            aria-label={t('dialog.next')}
            disabled={!next}
            onClick={() => step(next)}
          >
            <span aria-hidden="true">›</span>
          </button>
        </div>
      </div>
      <div className="kit-dialog__body">
        <CardTitleIdContext.Provider value={titleId}>
          <CardTextsContext.Provider value={texts}>
            <CardFace card={shown} variant="full" />
          </CardTextsContext.Provider>
        </CardTitleIdContext.Provider>
        {parts.note && language !== game.languages[0] ? (
          <Part name="note">
            <parts.note
              card={card}
              original={original}
              language={language}
              texts={translated(card.id)}
              inOriginal={inOriginal}
              showOriginal={(fields) => setNote({ id: card.id, inOriginal: fields, marked })}
              marked={marked}
              mark={(fields) => setNote({ id: card.id, inOriginal, marked: fields })}
            />
          </Part>
        ) : null}
        {parts.card ? (
          <Part name="card">
            <parts.card card={card} />
          </Part>
        ) : null}
      </div>
      <div className="kit-dialog__foot">
        {/* A key of the data file that is printed on no card says nothing to a player: `site.idShown: false`. */}
        {game.site.idShown === false ? null : <span className="kit-dialog__id">{t('card.number', { id: card.id })}</span>}
        {typeof navigator !== 'undefined' && navigator.clipboard ? (
          <button type="button" className="kit-button" onClick={copy}>
            {t('dialog.copy')}
          </button>
        ) : null}
        <span className="kit-dialog__copied" role="status">
          {copied ? t('dialog.copied') : ''}
        </span>
      </div>
    </dialog>
  );
}
