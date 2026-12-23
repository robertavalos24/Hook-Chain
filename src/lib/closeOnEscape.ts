import { useEffect, useRef } from 'react';

/** Keeps track of the pop-ups that are open, so Escape closes the one on top and only that one. */
export function createEscapeStack() {
  const open: Array<{ close: () => void }> = [];
  return {
    /** Call when a pop-up opens; the function it returns is for when it goes away. */
    open(close: () => void): () => void {
      const layer = { close };
      open.push(layer);
      return () => {
        const at = open.indexOf(layer);
        if (at >= 0) open.splice(at, 1);
      };
    },
    /** Closes the pop-up on top. False when none is open. */
    press(): boolean {
      const top = open[open.length - 1];
      if (!top) return false;
      top.close();
      return true;
    }
  };
}

const stack = createEscapeStack();
let listening = false;

const isTyping = (el: Element | null): el is HTMLElement =>
  el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

function onKeyDown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return;
  // While someone is typing, the first press only leaves the field, so a slip never loses what was typed.
  const field = document.activeElement;
  if (isTyping(field)) {
    field.blur();
    return;
  }
  if (stack.press()) event.preventDefault();
}

/** Closes a pop-up with the Escape key for as long as it is on screen. `busy` holds it open while it is saving. */
export function useCloseOnEscape(close: () => void, busy = false): void {
  const latest = useRef({ close, busy });
  latest.current = { close, busy };
  useEffect(() => {
    if (!listening) {
      document.addEventListener('keydown', onKeyDown);
      listening = true;
    }
    return stack.open(() => {
      if (!latest.current.busy) latest.current.close();
    });
  }, []);
}
