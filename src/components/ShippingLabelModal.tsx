import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Printer, Tag, X } from 'lucide-react';
import CloseOnEscape from './CloseOnEscape';
import { customerRealName } from '../lib/customerName';
import {
  DEFAULT_RETURN_ADDRESS,
  RETURN_ADDRESS_STORAGE_KEY,
  SHIPPING_LABEL_CSS,
  ShippingLabelSize,
  buildShippingLabelData,
  renderShippingLabelBody,
  renderShippingLabelDocument,
} from '../lib/shippingLabel';

interface ShippingLabelModalProps {
  order: any | null;
  onClose: () => void;
}

function readSavedReturnAddress(): string {
  try {
    return window.localStorage.getItem(RETURN_ADDRESS_STORAGE_KEY) || DEFAULT_RETURN_ADDRESS;
  } catch {
    return DEFAULT_RETURN_ADDRESS;
  }
}

/** Prints a full HTML document through a hidden frame, so the admin page itself is not printed. */
function printDocument(html: string) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.position = 'fixed';
  frame.style.right = '0';
  frame.style.bottom = '0';
  frame.style.width = '0';
  frame.style.height = '0';
  frame.style.border = '0';
  document.body.appendChild(frame);
  const cleanup = () => setTimeout(() => frame.remove(), 1000);
  frame.onload = () => {
    const win = frame.contentWindow;
    if (!win) return cleanup();
    win.focus();
    win.addEventListener('afterprint', cleanup, { once: true });
    win.print();
    setTimeout(cleanup, 60000);
  };
  frame.srcdoc = html;
}

export const ShippingLabelModal: React.FC<ShippingLabelModalProps> = ({ order, onClose }) => {
  const [returnAddress, setReturnAddress] = useState<string>(DEFAULT_RETURN_ADDRESS);
  const [toName, setToName] = useState('');
  const [toAddress, setToAddress] = useState('');
  const [size, setSize] = useState<ShippingLabelSize>('4x6');

  useEffect(() => {
    if (!order) return;
    setReturnAddress(readSavedReturnAddress());
    setToName(customerRealName(order));
    setToAddress(String(order.shippingAddress || ''));
  }, [order?.id, order?.orderId]);

  const data = useMemo(
    () => (order ? buildShippingLabelData(order, { returnAddress, toName, toAddress }) : null),
    [order, returnAddress, toName, toAddress]
  );

  if (!order || !data) return null;

  const handleReturnAddressChange = (value: string) => {
    setReturnAddress(value);
    try {
      window.localStorage.setItem(RETURN_ADDRESS_STORAGE_KEY, value);
    } catch {
      /* storage unavailable: the address still prints */
    }
  };

  const canPrint = data.toName && data.toLines.length > 0 && data.fromLines.length > 0;

  const inputClass =
    'w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#7A5D33]/40 focus:border-[#7A5D33]';
  const labelClass = 'block text-[11px] font-mono font-semibold uppercase tracking-wider text-stone-500 mb-1';

  return (
    <div
      data-testid="shipping-label-modal"
      className="fixed inset-0 z-50 bg-stone-900/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <CloseOnEscape close={onClose} />
      <div
        className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-stone-200 overflow-hidden my-auto animate-fadeIn"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3 bg-[#FAF8F5] border-b border-stone-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Tag size={17} className="text-[#7A5D33] shrink-0" />
            <div className="min-w-0">
              <div className="font-serif font-bold text-base text-[#1C1917] leading-tight">Shipping label</div>
              {data.orderId && (
                <div className="font-mono text-[11px] text-stone-500 truncate">{data.orderId}</div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-200/60 transition-colors cursor-pointer"
            aria-label="Close shipping label"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 grid gap-5 md:grid-cols-[1fr_auto]">
          <div className="space-y-4 min-w-0">
            <div>
              <label className={labelClass} htmlFor="label-to-name">Ship to (name)</label>
              <input
                id="label-to-name"
                data-testid="label-to-name"
                className={inputClass}
                value={toName}
                onChange={(e) => setToName(e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="label-to-address">Ship to (address)</label>
              <textarea
                id="label-to-address"
                data-testid="label-to-address"
                className={`${inputClass} min-h-[96px]`}
                value={toAddress}
                onChange={(e) => setToAddress(e.target.value)}
                placeholder={'123 Main St\nDallas, TX 75219'}
              />
              <p className="mt-1 text-[11px] text-stone-500">
                Changes here are for this label only. To fix the order itself, use Edit order.
              </p>
            </div>
            <div>
              <label className={labelClass} htmlFor="label-return-address">Your return address</label>
              <textarea
                id="label-return-address"
                data-testid="label-return-address"
                className={`${inputClass} min-h-[80px]`}
                value={returnAddress}
                onChange={(e) => handleReturnAddressChange(e.target.value)}
              />
              <p className="mt-1 text-[11px] text-stone-500">Remembered on this device.</p>
            </div>
            <div>
              <span className={labelClass}>Printer</span>
              <div className="grid grid-cols-2 gap-2">
                {([
                  ['4x6', '4×6 label printer'],
                  ['letter', 'Regular printer'],
                ] as [ShippingLabelSize, string][]).map(([value, text]) => (
                  <button
                    key={value}
                    type="button"
                    data-testid={`label-size-${value}`}
                    onClick={() => setSize(value)}
                    className={`min-h-[44px] px-3 rounded-xl border text-xs font-mono font-semibold transition-colors cursor-pointer ${
                      size === value
                        ? 'bg-[#1C1917] text-white border-[#1C1917]'
                        : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-100'
                    }`}
                  >
                    {text}
                  </button>
                ))}
              </div>
              {size === 'letter' && (
                <p className="mt-1 text-[11px] text-stone-500">
                  Prints a 4×6 label on plain paper: cut it out and tape it on, or use a half-sheet sticker.
                </p>
              )}
            </div>

            {data.warnings.length > 0 && (
              <ul
                data-testid="label-warnings"
                className="space-y-1 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[12px] text-amber-900"
              >
                {data.warnings.map((w) => (
                  <li key={w} className="flex items-start gap-1.5">
                    <AlertTriangle size={13} className="mt-0.5 shrink-0 text-amber-600" />
                    <span>{w}</span>
                  </li>
                ))}
              </ul>
            )}

            <button
              type="button"
              data-testid="label-print-btn"
              disabled={!canPrint}
              onClick={() => printDocument(renderShippingLabelDocument([data], size))}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1C1917] hover:bg-[#7A5D33] disabled:bg-stone-300 disabled:cursor-not-allowed text-white font-mono text-sm font-semibold transition-colors cursor-pointer"
            >
              <Printer size={16} />
              <span>Print label</span>
            </button>
            <p className="text-[11px] text-stone-500">
              This is an address label. Buy postage as usual, then add the tracking number to the order.
            </p>
          </div>

          <div className="flex justify-center md:block">
            <style>{SHIPPING_LABEL_CSS}</style>
            <div
              className="overflow-hidden shadow-md rounded-sm"
              style={{ width: '2.88in', height: '4.32in' }}
            >
              <div
                data-testid="label-preview"
                style={{ transform: 'scale(0.72)', transformOrigin: 'top left' }}
                dangerouslySetInnerHTML={{ __html: renderShippingLabelBody(data) }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
