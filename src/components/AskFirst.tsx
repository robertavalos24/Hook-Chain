import React, { useState } from 'react';
import { X } from 'lucide-react';
import CloseOnEscape from './CloseOnEscape';

interface Props {
  title: string;
  /** What the button that deletes says. */
  button: string;
  testId: string;
  /** Deletes it. Answers why that didn't work, or nothing when it did. */
  onYes: () => Promise<string>;
  onClose: () => void;
  children: React.ReactNode;
}

/** Asks before something is deleted for good. It stays open and says why when that didn't work. */
export default function AskFirst({ title, button, testId, onYes, onClose, children }: Props) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const go = async () => {
    setProblem('');
    setBusy(true);
    const why = await onYes();
    setBusy(false);
    if (why) setProblem(why);
    else onClose();
  };
  return (
    <div className="fixed inset-0 z-[99999] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <CloseOnEscape close={onClose} busy={busy} />
      <div role="dialog" aria-modal="true" aria-labelledby="ask-first-title" className="w-full max-w-md bg-white border border-stone-200 rounded-2xl shadow-2xl p-5 space-y-4 animate-fadeIn">
        <div className="flex items-center justify-between gap-3">
          <h3 id="ask-first-title" className="font-serif font-bold text-lg text-stone-900">{title}</h3>
          <button type="button" onClick={onClose} disabled={busy} title="Close" aria-label="Close" className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-stone-500 hover:text-stone-900 cursor-pointer disabled:opacity-40">
            <X size={18} />
          </button>
        </div>
        <div className="space-y-3 text-[13px] text-stone-700">{children}</div>
        {problem && <p role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-md text-[13px] text-rose-700">{problem}</p>}
        <div className="flex items-center justify-end gap-2.5">
          <button type="button" onClick={onClose} disabled={busy} className="min-h-[44px] px-3.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-[13px] text-stone-700 transition-colors cursor-pointer disabled:opacity-40">Cancel</button>
          <button type="button" data-testid={testId} onClick={go} disabled={busy} className="min-h-[44px] px-4 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-[13px] font-medium transition-colors cursor-pointer disabled:opacity-50">
            {busy ? 'Deleting…' : button}
          </button>
        </div>
      </div>
    </div>
  );
}
