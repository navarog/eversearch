/**
 * A card's details, in a dialog with its own address. The browser's own
 * <dialog> gives the focus trap and Esc; Back closes it because opening it
 * added a history entry; focus goes back to where it came from.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { CardTitleIdContext, useKit } from '../app/context.tsx';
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
  const { game, t, store, slugOf, CardFace, parts } = useKit();
  const dialog = useRef<HTMLDialogElement>(null);
  const beside = useClickBeside(dialog, () => store.closeCard());
  const titleId = useId();
  const [copied, setCopied] = useState(false);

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
    setCopied(false);
    // Stepping rewrites the entry: one Back still closes the details.
    store.go({ name: 'card', slug: slugOf.get(to.id)! }, view, 'replace');
  };

  const copy = async () => {
    const href = placeHref(game, { name: 'card', slug: slugOf.get(card.id)! });
    try {
      await navigator.clipboard.writeText(new URL(href, location.origin).href);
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
        if (event.key === 'ArrowLeft') step(previous);
        else if (event.key === 'ArrowRight') step(next);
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
          <CardFace card={card} variant="full" />
        </CardTitleIdContext.Provider>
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
