import { useState } from 'react';

/**
 * The id of something new, made once each time its form opens. When the answer to a save gets lost the form stays open,
 * and the next press sends the same id again: the studio then has one order, bag or entry, not two.
 */
export function useNewId(prefix: string, isOpen = true): string {
  const [made, setMade] = useState({ isOpen: false, id: '' });
  // While the form is being drawn, not after it: it never stands there with the last one's id.
  if (made.isOpen !== isOpen) setMade({ isOpen, id: isOpen ? `${prefix}_${Date.now()}` : '' });
  return made.id;
}
