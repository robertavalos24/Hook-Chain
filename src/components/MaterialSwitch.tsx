import React from 'react';
import { MATERIAL_FILTERS, type MaterialFilter } from '../lib/saleMaterial';

/** All / Crochet / Leather, used on Orders, the sales report and bookkeeping. */
export default function MaterialSwitch({
  value,
  onChange,
  testId,
  label
}: {
  value: MaterialFilter;
  onChange: (next: MaterialFilter) => void;
  testId: string;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-xl border border-stone-200 bg-white p-0.5 print:hidden">
      {MATERIAL_FILTERS.map((choice) => (
        <button
          key={choice.value}
          type="button"
          data-testid={`${testId}-${choice.value}`}
          aria-pressed={value === choice.value}
          onClick={() => onChange(choice.value)}
          className={`min-h-[44px] px-4 rounded-[10px] text-[13px] font-medium transition-colors cursor-pointer ${
            value === choice.value ? 'bg-[#1C1917] text-white' : 'text-stone-600 hover:bg-stone-100'
          }`}
        >
          {choice.label}
        </button>
      ))}
    </div>
  );
}
