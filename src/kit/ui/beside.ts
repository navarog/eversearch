/**
 * A click on the dimmed page beside an open `<dialog>`, which closes it.
 *
 * Such a click has the dialog itself as its target. So has a click on the
 * dialog's own padding or on the gap between two of its parts, and so has a
 * press that began on the dialog's text and was let go beside it (marking
 * text with the mouse). Only the place tells them apart: the press and the
 * click both have to lie outside the dialog's box.
 */
import { useRef } from 'react';
import type { RefObject } from 'react';

interface Pointed {
  readonly target: EventTarget;
  readonly clientX: number;
  readonly clientY: number;
}

export function useClickBeside(dialog: RefObject<HTMLDialogElement | null>, onBeside: () => void) {
  const pressedBeside = useRef(false);
  const beside = (event: Pointed): boolean => {
    const element = dialog.current;
    if (!element || event.target !== element) return false;
    const box = element.getBoundingClientRect();
    return event.clientX < box.left || event.clientX >= box.right || event.clientY < box.top || event.clientY >= box.bottom;
  };
  return {
    onPointerDown: (event: Pointed) => {
      pressedBeside.current = beside(event);
    },
    onClick: (event: Pointed) => {
      const pressed = pressedBeside.current;
      pressedBeside.current = false;
      if (pressed && beside(event)) onBeside();
    },
  };
}
