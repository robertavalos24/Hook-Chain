import React from 'react';

export const FIELD = 'w-full min-h-[44px] px-3 py-2 text-[15px] bg-white border border-stone-300 rounded-md focus:outline-none focus:border-[#7A5D33] focus:ring-1 focus:ring-[#7A5D33]';
export const LABEL = 'block mb-1 text-[13px] font-medium text-[#1C1814]';
export const HINT = 'mt-1 text-[12px] text-[#6B5D4F]';
export const QUIET = 'min-h-[44px] text-[13px] text-[#7A5D33] underline underline-offset-2 cursor-pointer';

/** A box of a form with its label over it. The label is what somebody hears who can't see the form. */
export function Box({ id, label, hint, wide = true, children }: { id: string; label: string; hint?: string; wide?: boolean; children: React.ReactElement }) {
  return (
    <div className={wide ? '' : 'flex-1 min-w-[130px]'}>
      <label htmlFor={id} className={LABEL}>{label}</label>
      {React.cloneElement(children, { id, className: FIELD } as any)}
      {hint && <p className={HINT}>{hint}</p>}
    </div>
  );
}
