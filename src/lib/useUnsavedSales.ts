import { useEffect, useRef, useState } from 'react';
import { readStored, writeStored } from './deviceStore';
import { LAST_SALE_KEY, type LastSale } from './registerSale';
import { sendSave, type SaveReply } from './studioSave';
import { UNSAVED_SALES_KEY, finishedSale, readUnsavedSales, saleRequest, unsavedSalesQueue, type PaidSale } from './unsavedSales';

const SEND_EVERY_MS = 30_000;
const kept = () => readUnsavedSales(readStored(UNSAVED_SALES_KEY));

/** The shop has the sale. A register in another open tab, which may still be asking about it, reads this note. */
export function noteFinished(sale: PaidSale, answer: any): LastSale {
  const done = finishedSale(sale, answer, Date.now());
  writeStored(LAST_SALE_KEY, JSON.stringify(done));
  return done;
}

/**
 * The paid sales on this device that the shop doesn't have yet. They are sent when the page opens, every half minute,
 * and as soon as the connection is back. `onSent` hears what came of each.
 */
export function useUnsavedSales(onSent: (sale: PaidSale, reply: SaveReply) => void) {
  const [unsaved, setUnsaved] = useState(kept);
  /** What the shop answered the last time it didn't take one. */
  const [status, setStatus] = useState(500);
  const tell = useRef(onSent);
  tell.current = onSent;
  const [queue] = useState(() =>
    unsavedSalesQueue(
      { read: () => readStored(UNSAVED_SALES_KEY), write: (raw) => writeStored(UNSAVED_SALES_KEY, raw) },
      (sale) => sendSave('POST', '/api/pos/checkout', saleRequest(sale, Date.now())),
      {
        changed: setUnsaved,
        sent: (sale, reply) => {
          if (reply.ok) noteFinished(sale, reply.body);
          else setStatus(reply.status);
          tell.current(sale, reply);
        }
      }
    )
  );

  useEffect(() => {
    const sendAll = () => void queue.sendAll();
    sendAll();
    const timer = window.setInterval(sendAll, SEND_EVERY_MS);
    // Another open tab put a sale on the list, or got one through.
    const onStorage = (event: StorageEvent) => {
      if (!event.key || event.key === UNSAVED_SALES_KEY) setUnsaved(kept());
    };
    window.addEventListener('online', sendAll);
    window.addEventListener('storage', onStorage);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', sendAll);
      window.removeEventListener('storage', onStorage);
    };
  }, [queue]);

  return { ...queue, unsaved, status };
}
