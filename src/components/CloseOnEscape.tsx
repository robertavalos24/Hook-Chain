import { useCloseOnEscape } from '../lib/closeOnEscape';

/** Goes inside a pop-up that is only drawn while it is open: Escape then closes it, but not while it is saving. */
export default function CloseOnEscape({ close, busy = false }: { close: () => void; busy?: boolean }) {
  useCloseOnEscape(close, busy);
  return null;
}
