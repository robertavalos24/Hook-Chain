import React from 'react';
import { AlertCircle } from 'lucide-react';
import { savedNowMessage, unsavedCountLabel, whatSavesIt } from '../lib/unsavedSales';
import { useUnsavedSales } from '../lib/useUnsavedSales';

/** While the register is closed, the studio sends the paid sales that are still on this device, and says so. */
export default function UnsavedSalesNotice({ onSaved, onOpenRegister }: { onSaved: (message: string) => void; onOpenRegister: () => void }) {
  const { unsaved, status } = useUnsavedSales((sale, reply) => {
    if (reply.ok) onSaved(savedNowMessage(sale, reply.body));
  });

  if (!unsaved.length) return null;
  return (
    <div
      role="status"
      data-testid="studio-unsaved-sales"
      className="m-3 mb-0 sm:mx-8 sm:mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-amber-50 border border-amber-300 text-amber-950 rounded-2xl p-4 text-sm"
    >
      <p className="flex items-start gap-2">
        <AlertCircle size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          {unsavedCountLabel(unsaved.length)} {whatSavesIt(status)}
        </span>
      </p>
      <button
        type="button"
        onClick={() => (status === 401 ? window.location.reload() : onOpenRegister())}
        className="shrink-0 px-4 py-2 min-h-[44px] rounded-xl text-xs font-semibold bg-[#1C1917] text-white hover:bg-[#7A5D33] transition-colors cursor-pointer"
      >
        {status === 401 ? 'Enter PIN' : 'Open the register'}
      </button>
    </div>
  );
}
