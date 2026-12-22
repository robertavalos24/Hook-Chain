import React, { useState } from 'react';

export interface AppliedDiscount {
  code: string;
  amountOff: number;
  label: string;
  /** The email it was checked with (some codes belong to one customer) */
  email?: string;
}

interface Props {
  kind: 'ready' | 'custom';
  /** Bag price the code is worked out on (before gift wrap) */
  subtotal: number;
  applied: AppliedDiscount | null;
  onChange: (d: AppliedDiscount | null) => void;
  /** The checkout's email, shared with the form so the customer types it once */
  email: string;
  onEmailChange: (email: string) => void;
  className?: string;
}

/** "Have a code?" link that opens a small field; the server checks the code. */
export default function DiscountCodeField({ kind, subtotal, applied, onChange, email, onEmailChange, className = '' }: Props) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [askEmail, setAskEmail] = useState(false);

  const apply = async () => {
    const clean = code.trim();
    if (!clean) return setError('Enter a code.');
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/discounts/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: clean, kind, subtotal, customerEmail: email.trim() })
      });
      const data = await res.json().catch(() => ({}));
      if (!data?.ok) {
        if (data?.needsEmail) setAskEmail(true);
        setError(data?.reason || 'That code can’t be used.');
        onChange(null);
      } else {
        onChange({ code: data.code, amountOff: Number(data.amountOff) || 0, label: data.label, email: email.trim() });
        setAskEmail(false);
        setCode('');
        setOpen(false);
      }
    } catch (_) {
      setError('Couldn’t check that code. Try again.');
    } finally {
      setBusy(false);
    }
  };

  if (applied) {
    return (
      <div className={`flex items-center justify-between gap-3 text-[13px] ${className}`} data-testid="discount-applied">
        <span className="text-[#1C1814]">
          Code <strong className="tracking-wide">{applied.code}</strong>: {applied.label}
        </span>
        <button type="button" onClick={() => onChange(null)} className="underline underline-offset-2 text-[#6B5D4F] min-h-[36px]">
          Remove
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={`text-[13px] underline underline-offset-2 text-[#7A5D33] min-h-[36px] ${className}`} data-testid="discount-open">
        Have a discount code?
      </button>
    );
  }

  return (
    <div className={`space-y-1.5 ${className}`}>
      <label htmlFor={`discount-${kind}`} className="block text-[13px] font-medium text-[#1C1814]">Discount code</label>
      <div className="flex gap-2">
        <input
          id={`discount-${kind}`}
          data-testid="discount-input"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void apply();
            }
          }}
          autoCapitalize="characters"
          autoComplete="off"
          placeholder="THANKYOU10"
          className="flex-1 min-w-0 px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:border-[#7A5D33] focus:ring-1 focus:ring-[#7A5D33] tracking-wide"
        />
        <button
          type="button"
          onClick={apply}
          disabled={busy}
          data-testid="discount-apply"
          className="px-4 min-h-[40px] rounded-lg border border-[#1C1814] text-[12px] uppercase tracking-[0.14em] disabled:opacity-50"
        >
          {busy ? 'Checking…' : 'Apply'}
        </button>
      </div>
      {askEmail && (
        <div>
          <label htmlFor={`discount-email-${kind}`} className="block text-[13px] font-medium text-[#1C1814] mb-1">Email the code was sent to</label>
          <input
            id={`discount-email-${kind}`}
            data-testid="discount-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void apply();
              }
            }}
            className="w-full min-h-[44px] px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:border-[#7A5D33] focus:ring-1 focus:ring-[#7A5D33]"
          />
        </div>
      )}
      {error && <p className="text-[13px] text-red-800" role="alert">{error}</p>}
    </div>
  );
}
