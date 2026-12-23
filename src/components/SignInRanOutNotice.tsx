import React, { useEffect, useRef, useState } from 'react';
import { getAdminAuthHeaders } from './OrderPaymentActions';
import { readReply } from '../lib/studioSave';
import { signInCheckDue, signInRanOut } from '../lib/signInWatch';

/**
 * Says so when the sign-in has run out while the admin was left open. From then on the shop refuses
 * every change, and each screen can only say that its own change wasn't saved.
 *
 * It sits above the pop-ups, because that is where most saving is done. "Enter PIN" loads the page
 * again, and the page asks for the PIN as it always has.
 */
export default function SignInRanOutNotice() {
  const [ranOut, setRanOut] = useState(false);
  const saysSoNow = useRef(false);
  const lastAsked = useRef(Date.now());

  useEffect(() => {
    let closed = false;
    const ask = async (justCameBack: boolean) => {
      const now = Date.now();
      // Once the notice is up, it asks more often, so a mistaken one goes away by itself.
      if (document.hidden || !signInCheckDue(lastAsked.current, now, justCameBack || saysSoNow.current)) return;
      lastAsked.current = now;
      const { status } = await readReply(fetch('/api/admin/verify-session', { headers: getAdminAuthHeaders() }));
      if (closed) return;
      saysSoNow.current = signInRanOut(status, saysSoNow.current);
      setRanOut(saysSoNow.current);
    };
    const whileOpen = () => void ask(false);
    const onReturn = () => void ask(true);
    const timer = window.setInterval(whileOpen, 60 * 1000);
    window.addEventListener('focus', onReturn);
    document.addEventListener('visibilitychange', onReturn);
    return () => {
      closed = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', onReturn);
      document.removeEventListener('visibilitychange', onReturn);
    };
  }, []);

  if (!ranOut) return null;
  return (
    <div
      role="alert"
      data-testid="sign-in-ran-out"
      className="fixed inset-x-0 bottom-0 z-[10000000] bg-[#8F1D38] text-white shadow-2xl px-4 sm:px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div className="max-w-4xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-sm leading-relaxed">
          The studio locks itself after 12 hours, so nothing is being saved now. Copy anything you’ve typed, then enter your PIN again.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-[44px] px-5 rounded-lg bg-white text-[#1C1917] text-sm font-medium shrink-0 cursor-pointer hover:bg-[#FAF8F5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Enter PIN
        </button>
      </div>
    </div>
  );
}
