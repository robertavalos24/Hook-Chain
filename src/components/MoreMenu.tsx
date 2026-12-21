import React, { useEffect, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';

export interface MoreMenuItem {
  label: string;
  icon?: React.ReactNode;
  onSelect: () => void;
  danger?: boolean;
  testId?: string;
}

interface Props {
  items: MoreMenuItem[];
  /** What the menu is for, read out by screen readers ("More for Ella B"). */
  label: string;
  testId?: string;
  align?: 'left' | 'right';
  /** Open upwards (default, for buttons at the bottom of a card) or downwards. */
  direction?: 'up' | 'down';
  className?: string;
}

/**
 * A small "…" button that keeps rarely used or risky actions (donate, delete)
 * out of the way. The actions themselves still open their own confirm step.
 */
export default function MoreMenu({ items, label, testId, align = 'right', direction = 'up', className = '' }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('touchstart', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('touchstart', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className={`relative inline-flex ${className}`} onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        data-testid={testId}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-10 h-10 rounded-xl border border-stone-200 bg-white text-stone-600 hover:text-stone-900 hover:border-stone-400 flex items-center justify-center cursor-pointer"
      >
        <MoreHorizontal size={16} />
      </button>
      {open && (
        <div
          role="menu"
          className={`absolute z-30 ${direction === 'up' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'} ${align === 'right' ? 'right-0' : 'left-0'} min-w-[180px] py-1.5 rounded-xl border border-stone-200 bg-white shadow-lg text-[13px]`}
        >
          {items.map((item, i) => (
            <React.Fragment key={item.label}>
              {item.danger && i > 0 && <div className="my-1 border-t border-stone-100" />}
              <button
                type="button"
                role="menuitem"
                data-testid={item.testId}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
                className={`w-full min-h-[40px] px-3.5 py-2 text-left flex items-center gap-2 cursor-pointer ${
                  item.danger ? 'text-rose-700 hover:bg-rose-50' : 'text-stone-800 hover:bg-stone-50'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
}
