import React, { useState } from 'react';
import { X } from 'lucide-react';
import { dollars } from '../lib/money';
import { saleBags, saleTime, whatSavesIt, whyNotSavedYet, type PaidSale } from '../lib/unsavedSales';

interface Props {
  sales: PaidSale[];
  /** What the shop answered the last time it didn't take one. */
  status: number;
  onTry: () => Promise<void>;
  onRemove: (saleId: string) => void;
  onClose: () => void;
}

/** The register's list of paid sales that the shop doesn't have yet. */
export default function UnsavedSalesSheet({ sales, status, onTry, onRemove, onClose }: Props) {
  const [isTrying, setIsTrying] = useState(false);
  /** The sale whose "Remove" was pressed: it asks first. */
  const [removing, setRemoving] = useState('');

  const tryNow = async () => {
    setIsTrying(true);
    await onTry();
    setIsTrying(false);
  };

  return (
    <>
      <div className="reg-veil" onClick={onClose} />
      <section className="reg-sheet" data-testid="unsaved-sales" role="dialog" aria-modal="true" aria-label="Not saved yet">
        <div className="reg-sheet-h">
          <div className="reg-sheet-t" role="heading" aria-level={2}>
            Not saved yet
          </div>
          <button type="button" className="reg-icon" aria-label="Close" onClick={onClose}>
            <X size={22} />
          </button>
        </div>
        <p className="reg-note">
          {whyNotSavedYet(status)} These sales are paid and kept on this device. {whatSavesIt(status)}
        </p>
        <ul className="reg-unsaved">
          {sales.map((sale) => (
            <li key={sale.saleId} data-testid="unsaved-sale">
              <div className="reg-unsaved-row">
                <b>{dollars(sale.cartTotal)}</b>
                <span>{saleTime(sale.startedAt)}</span>
              </div>
              <div className="reg-unsaved-row">
                <span>{saleBags(sale)}</span>
                {removing !== sale.saleId && (
                  <button type="button" className="reg-quiet" onClick={() => setRemoving(sale.saleId)}>
                    Remove
                  </button>
                )}
              </div>
              {removing === sale.saleId && (
                <div className="reg-alert">
                  It won't be in your sales. Add it in Orders if it was paid.
                  <div className="reg-alert-btns">
                    <button type="button" className="is-main" onClick={() => onRemove(sale.saleId)}>
                      Remove it
                    </button>
                    <button type="button" onClick={() => setRemoving('')}>
                      Keep it
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
        {status === 401 ? (
          <button type="button" className="reg-charge reg-charge--full" onClick={() => window.location.reload()}>
            Enter PIN
          </button>
        ) : (
          <button type="button" className="reg-charge reg-charge--full" disabled={isTrying} onClick={tryNow}>
            {isTrying ? 'Saving…' : 'Try now'}
          </button>
        )}
      </section>
    </>
  );
}
