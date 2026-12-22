import React, { useState } from 'react';
import { orderRowNextStep } from '../lib/orderRows';

interface Props {
  order: any;
  /** The page's own test for a donated bag, which has no next step. */
  donation?: boolean;
  onSetStatus: (orderId: string, status: string) => void | Promise<void>;
  /** "Ship order" opens the order's tracking box instead of saving a status. */
  onShip: (order: any) => void;
  className?: string;
}

/** The one button on an order: the next thing to do with it. A finished order has none. */
export default function OrderNextStepButton({ order, donation, onSetStatus, onShip, className = '' }: Props) {
  const [busy, setBusy] = useState(false);
  const step = orderRowNextStep(order, { donation });
  if (!step) return null;
  const id = String(order?.id || order?.orderId || '');

  const run = async () => {
    if (step.kind === 'ship') {
      onShip(order);
      return;
    }
    setBusy(true);
    try {
      await onSetStatus(id, step.status);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        run();
      }}
      disabled={busy}
      data-testid={`order-next-step-${id}`}
      className={`min-h-[40px] px-3.5 inline-flex items-center justify-center rounded-lg bg-[#1C1814] hover:bg-[#7A5D33] text-[#F5F0E8] text-xs font-medium whitespace-nowrap cursor-pointer disabled:opacity-50 transition-colors ${className}`}
    >
      {busy ? 'Saving…' : step.label}
    </button>
  );
}
