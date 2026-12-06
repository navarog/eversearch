/**
 * The question about Google Analytics, asked before anything is sent to Google.
 *
 * On a first visit it stands in the page, after the header and before the
 * search box and the list: it covers nothing, and the keyboard gets to it
 * early. Opened again from the footer it is a small dialog: the visitor asked
 * for it there, at the end of the page, and the browser's own <dialog> keeps
 * the focus inside, closes on Esc and gives the focus back.
 */
import { useEffect, useRef } from 'react';
import { useKit } from '../app/context.tsx';
import { useClickBeside } from './beside.ts';
import { QuestionWords } from './Count.tsx';

/** `byKeyboard`: the answer was given with Enter or Space, not with a pointer. */
export type OnAnswer = (agreed: boolean, byKeyboard: boolean) => void;

/** The words and the two answers, of equal weight. */
function Question({ onAnswer }: { onAnswer: OnAnswer }) {
  const { t } = useKit();
  return (
    <>
      {/* Where visits are counted without cookies anyway, the question says so first. */}
      {KIT_COUNT ? <QuestionWords /> : <p>{t('consent.text')}</p>}
      <div className="kit-consent__buttons">
        {/* A click that no pointer made (detail 0) came from the keyboard. */}
        <button type="button" className="kit-button" data-consent-answer="no" onClick={(event) => onAnswer(false, event.detail === 0)}>
          {t('consent.no')}
        </button>
        <button type="button" className="kit-button" data-consent-answer="yes" onClick={(event) => onAnswer(true, event.detail === 0)}>
          {t('consent.yes')}
        </button>
      </div>
    </>
  );
}

/** The question in the page, for a visitor who has not answered yet. */
export function ConsentQuestion({ onAnswer }: { onAnswer: OnAnswer }) {
  const { t } = useKit();
  return (
    <section className="kit-consent" aria-label={t('consent.title')} data-consent="page">
      <Question onAnswer={onAnswer} />
    </section>
  );
}

/**
 * The question opened again from the footer. `onClose` is Esc or a click beside it: the answer stays as
 * it was. A click on the dialog's own edge, or between its parts, is neither: a tap that just missed an
 * answer must not look like one.
 */
export function ConsentDialog({ onAnswer, onClose }: { onAnswer: OnAnswer; onClose: () => void }) {
  const { t } = useKit();
  const dialog = useRef<HTMLDialogElement>(null);
  const beside = useClickBeside(dialog, onClose);

  useEffect(() => {
    const element = dialog.current!;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    element.showModal();
    return () => {
      element.close();
      // Back to the footer's button, where the browser has not done so itself.
      if (opener && opener.isConnected && opener !== document.body) opener.focus({ preventScroll: true });
    };
  }, []);

  return (
    // A dialog is where Esc and a click on the dimmed page around it belong; Esc arrives as "cancel".
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events
    <dialog
      ref={dialog}
      className="kit-consent kit-consent--dialog"
      aria-label={t('consent.title')}
      data-consent="dialog"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onPointerDown={beside.onPointerDown}
      onClick={beside.onClick}
    >
      <Question onAnswer={onAnswer} />
    </dialog>
  );
}
