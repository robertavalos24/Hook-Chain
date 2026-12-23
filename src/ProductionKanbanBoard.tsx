import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Mail, MoreHorizontal, X } from 'lucide-react';
import EmailCustomerModal from './components/EmailCustomerModal';
import { FirestoreOrderRecord, updateOrderFirestoreStatus } from './lib/firebase';
import { applyOrderPaymentFields, isPickupOrder } from './lib/orderPayments';
import { useBodyScrollLock } from './lib/useBodyScrollLock';
import {
  BOARD_COLUMN_TITLES,
  BoardColumnId,
  BoardFlag,
  BoardStep,
  boardBagName,
  boardColumnFor,
  boardFlags,
  boardNextStep,
  boardPreviousStep,
  boardPrice,
  boardWho,
  isOnBoard,
  matchesBoardSearch,
  shownInDone,
  sortBoardColumn,
  statusForColumn,
} from './lib/productionBoard';
import {
  OrderPaymentSummary,
  RecordPaymentModal,
  SendBalanceLinkModal,
  EditOrderModal,
} from './components/OrderPaymentActions';
import { PrintableOrderInvoiceModal } from './components/PrintableOrderInvoiceModal';
import { ShippingLabelModal } from './components/ShippingLabelModal';

export type KanbanColumnId = BoardColumnId;

const COLUMNS: { id: BoardColumnId; subtitle: string }[] = [
  { id: 'pending', subtitle: 'Not started yet' },
  { id: 'in_production', subtitle: 'On the hook now' },
  { id: 'ready_fulfillment', subtitle: 'Waiting for pickup, or on its way' },
  { id: 'completed', subtitle: 'Delivered or picked up' },
];

const FLAG_TONE: Record<BoardFlag['tone'], string> = {
  owes: 'text-[#B42345]',
  warn: 'text-[#8A5A00]',
  note: 'text-[#6E655C]',
  ok: 'text-[#1F6B4A]',
};

const PRIMARY_BUTTON =
  'min-h-[44px] px-4 rounded-xl bg-[#1C1814] text-[#FCFAF6] text-[15px] font-semibold cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-default [@media(hover:hover)]:hover:bg-[#7A5D33]';

export interface ProductionKanbanBoardProps {
  orders: FirestoreOrderRecord[];
  onOrderUpdated?: (orderId: string, newStatus: string) => void;
  /** `emailing` is the email this save sends the customer, if it sends one. */
  onOrderPaymentUpdated?: (updatedOrder: any, emailing?: unknown) => void;
  /** The Orders page's own names for a bag and its colour, so both screens say the same thing. */
  resolveModel?: (order: any) => string;
  resolveColor?: (order: any) => string;
}

export function ProductionKanbanBoard({
  orders,
  onOrderUpdated,
  onOrderPaymentUpdated,
  resolveModel,
  resolveColor,
}: ProductionKanbanBoardProps) {
  // Orders whose move is still being saved (more than one can be on its way at once).
  const [savingIds, setSavingIds] = useState<string[]>([]);
  const [filterQuery, setFilterQuery] = useState('');
  const [draggedOrderId, setDraggedOrderId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<BoardColumnId | null>(null);
  const [detailsOrderId, setDetailsOrderId] = useState<string | null>(null);
  const [showAllDone, setShowAllDone] = useState(false);
  const [recordPaymentOrder, setRecordPaymentOrder] = useState<any | null>(null);
  const [balanceLinkOrder, setBalanceLinkOrder] = useState<any | null>(null);
  const [printInvoiceOrder, setPrintInvoiceOrder] = useState<any | null>(null);
  const [shippingLabelOrder, setShippingLabelOrder] = useState<any | null>(null);
  const [editOrderTarget, setEditOrderTarget] = useState<any | null>(null);
  const [emailOrder, setEmailOrder] = useState<any | null>(null);
  const [localOrderOverrides, setLocalOrderOverrides] = useState<Record<string, any>>({});
  // The "…" button that opened the details, so closing puts the keyboard back where it was.
  const detailsOpenerRef = useRef<HTMLElement | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLocalOrderOverrides({});
  }, [orders]);

  const boardOrders = useMemo(
    () =>
      orders
        .map((o) => applyOrderPaymentFields(localOrderOverrides[o.id] ? { ...o, ...localOrderOverrides[o.id] } : o))
        .filter(isOnBoard),
    [orders, localOrderOverrides]
  );

  // An empty colour from the Orders page means "the name already says it", so it is passed on as it is.
  const bagNameOf = (order: any) => boardBagName(order, resolveModel?.(order), resolveColor ? resolveColor(order) : undefined);

  const { columns, shownCount } = useMemo(() => {
    const today = new Date();
    const grouped: Record<BoardColumnId, any[]> = { pending: [], in_production: [], ready_fulfillment: [], completed: [] };
    let count = 0;
    for (const order of boardOrders) {
      if (!matchesBoardSearch(order, filterQuery, bagNameOf(order))) continue;
      grouped[boardColumnFor(order)].push(order);
      count++;
    }
    (Object.keys(grouped) as BoardColumnId[]).forEach((id) => {
      grouped[id] = sortBoardColumn(grouped[id], id, today);
    });
    return { columns: grouped, shownCount: count };
  }, [boardOrders, filterQuery, resolveModel, resolveColor]);

  const detailsOrder = detailsOrderId ? boardOrders.find((o) => String(o.id) === detailsOrderId) || null : null;
  const anotherPopupIsOpen = Boolean(
    recordPaymentOrder || balanceLinkOrder || printInvoiceOrder || shippingLabelOrder || editOrderTarget || emailOrder
  );

  const closeDetails = () => {
    setDetailsOrderId(null);
    const opener = detailsOpenerRef.current;
    detailsOpenerRef.current = null;
    if (opener && document.contains(opener)) opener.focus();
  };

  const moveOrder = async (order: any, targetStatus: string) => {
    const id = String(order.id);
    if (savingIds.includes(id)) return;
    setSavingIds((prev) => [...prev, id]);
    try {
      if (onOrderUpdated) {
        await onOrderUpdated(order.id, targetStatus);
      } else {
        await updateOrderFirestoreStatus(order.id, targetStatus);
      }
    } catch (err) {
      console.error('Failed to move the order:', err);
    } finally {
      setSavingIds((prev) => prev.filter((x) => x !== id));
      // The card was redrawn in its new column, which drops the keyboard's place: put it back on
      // the card's "more" button (not its next-step button, so a second press cannot move it again).
      requestAnimationFrame(() => {
        if (document.activeElement && document.activeElement !== document.body) return;
        const more = boardRef.current?.querySelector<HTMLElement>(`[data-more="${CSS.escape(id)}"]`);
        more?.focus({ preventScroll: true });
      });
    }
  };

  /** A payment, price, tracking or pickup change made in one of the pop-ups. */
  const applyUpdatedOrder = (updatedOrder: any, emailing?: unknown) => {
    if (updatedOrder && updatedOrder.id) {
      setLocalOrderOverrides((prev) => ({ ...prev, [updatedOrder.id]: updatedOrder }));
    }
    if (onOrderPaymentUpdated) onOrderPaymentUpdated(updatedOrder, emailing);
  };

  const handleDrop = async (e: React.DragEvent, colId: BoardColumnId) => {
    e.preventDefault();
    setDragOverCol(null);
    const orderId = e.dataTransfer.getData('text/plain') || draggedOrderId;
    setDraggedOrderId(null);
    const target = orderId ? boardOrders.find((o) => String(o.id) === String(orderId)) : null;
    if (!target) return;
    const nextStatus = statusForColumn(target, colId);
    if (nextStatus) await moveOrder(target, nextStatus);
  };

  return (
    <div className="space-y-5" data-testid="production-board" ref={boardRef}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 sm:p-5 rounded-2xl border border-stone-200">
        <div className="min-w-0">
          <h3 className="font-serif text-lg text-[#1C1814]">Where every order is</h3>
          <p className="text-[13.5px] text-[#6E655C] mt-1 max-w-[62ch] leading-snug">
            A card&rsquo;s button moves it to the next step<span className="hidden md:inline">, or drag it to another column</span>. Tap a card for
            payments, labels and tracking.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="relative w-full sm:w-64">
            <input
              type="search"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Search name, bag or order"
              aria-label="Search the board by name, bag or order"
              data-testid="board-search"
              className="w-full h-[44px] pl-3.5 pr-11 bg-[#FAF8F5] border border-stone-200 rounded-xl text-sm focus:outline-none focus:border-[#7A5D33] transition-colors [&::-webkit-search-cancel-button]:hidden"
            />
            {filterQuery && (
              <button
                type="button"
                onClick={() => setFilterQuery('')}
                aria-label="Clear the search"
                className="absolute right-0 top-0 w-[44px] h-[44px] flex items-center justify-center text-[#6E655C] cursor-pointer"
              >
                <X size={15} />
              </button>
            )}
          </div>
          <div className="text-[13px] text-[#6E655C] whitespace-nowrap hidden lg:block" data-testid="board-count">
            {shownCount} order{shownCount === 1 ? '' : 's'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 xl:gap-5">
        {COLUMNS.map((col) => {
          const all = columns[col.id];
          const shown = col.id === 'completed' ? shownInDone(all, showAllDone, filterQuery) : all;
          const hidden = all.length - shown.length;
          const isOver = dragOverCol === col.id;
          const headingId = `board-col-${col.id}`;

          return (
            <section
              key={col.id}
              aria-labelledby={headingId}
              data-testid={`board-column-${col.id}`}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverCol !== col.id) setDragOverCol(col.id);
              }}
              onDragLeave={(e) => {
                // Moving over a card inside the column is not leaving the column.
                if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
                if (dragOverCol === col.id) setDragOverCol(null);
              }}
              onDrop={(e) => handleDrop(e, col.id)}
              className={`rounded-2xl border flex flex-col overflow-hidden transition-colors ${
                isOver ? 'border-[#7A5D33] bg-[#EFE5D3] ring-2 ring-[#7A5D33]/20' : 'border-[rgba(28,24,20,0.12)] bg-[#F1EBE1]'
              }`}
            >
              <div className="px-[14px] pt-3 pb-2.5 border-b border-[rgba(28,24,20,0.12)] bg-white" data-testid={`board-head-${col.id}`}>
                <div className="flex items-center justify-between gap-3">
                  <h4 id={headingId} className="font-serif text-base leading-none text-[#1C1814] min-w-0">
                    {BOARD_COLUMN_TITLES[col.id]}
                  </h4>
                  <span
                    className="shrink-0 min-w-[26px] h-[26px] px-2 rounded-full grid place-items-center text-[13px] font-semibold bg-[rgba(122,93,51,0.14)] text-[#7A5D33] tabular-nums"
                    aria-label={`${all.length} order${all.length === 1 ? '' : 's'}`}
                    data-testid={`board-count-${col.id}`}
                  >
                    {all.length}
                  </span>
                </div>
                <p className="text-[12.5px] text-[#6E655C] mt-1 leading-snug">{col.subtitle}</p>
              </div>

              <div className="p-[10px] flex-1 flex flex-col gap-2 min-h-[88px]">
                {all.length === 0 && (
                  <p className="py-6 px-3 text-center text-[13px] text-[#6E655C]">
                    {filterQuery.trim() ? 'No match here.' : 'Nothing here right now.'}
                  </p>
                )}

                {shown.map((order) => {
                  const id = String(order.id);
                  const isUpdating = savingIds.includes(id);
                  const bagName = bagNameOf(order);
                  const who = boardWho(order);
                  const flags = boardFlags(order);
                  const next = boardNextStep(order);
                  const openDetails = (opener: HTMLElement | null) => {
                    detailsOpenerRef.current = opener;
                    setDetailsOrderId(id);
                  };

                  return (
                    <article
                      key={id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', id);
                        setDraggedOrderId(id);
                      }}
                      onDragEnd={() => {
                        setDraggedOrderId(null);
                        setDragOverCol(null);
                      }}
                      onClick={(e) => {
                        // Buttons do their own thing; anywhere else on the card opens the rest.
                        if ((e.target as HTMLElement).closest('button')) return;
                        openDetails((e.currentTarget as HTMLElement).querySelector<HTMLElement>('[data-more]'));
                      }}
                      data-testid={`board-card-${id}`}
                      className={`relative bg-[#FFFEFB] rounded-xl border border-[rgba(28,24,20,0.12)] px-[14px] pt-[11px] pb-3 cursor-pointer transition-opacity ${
                        isUpdating ? 'opacity-60 pointer-events-none' : ''
                      }`}
                    >
                      <h5 className="font-serif text-[1.15rem] xl:text-[1rem] leading-[1.2] text-[#1C1814] break-words pr-8">{bagName}</h5>
                      {/* A full-size tap target tucked into the card's corner, so the name keeps its width. */}
                      <button
                        type="button"
                        data-more={id}
                        data-testid={`board-card-more-${id}`}
                        onClick={(e) => openDetails(e.currentTarget)}
                        aria-haspopup="dialog"
                        aria-label={`More for ${bagName}, ${who}`}
                        className="group absolute top-0 right-0 w-[46px] h-[44px] grid place-items-center rounded-xl cursor-pointer"
                      >
                        <span className="w-8 h-7 grid place-items-center rounded-lg text-[#6E655C] transition-colors [@media(hover:hover)]:group-hover:bg-[#F1EBE1] [@media(hover:hover)]:group-hover:text-[#1C1814]">
                          <MoreHorizontal size={20} />
                        </span>
                      </button>

                      <div className="mt-0.5 flex items-baseline justify-between gap-2.5 text-[13.5px] text-[#6E655C]">
                        <span className="min-w-0 break-words">{who}</span>
                        <span className="shrink-0 font-medium text-[#1C1814] tabular-nums">{boardPrice(order)}</span>
                      </div>

                      {flags.map((flag) => (
                        <p key={flag.text} data-tone={flag.tone} className={`mt-1 text-[13.5px] font-medium leading-snug ${FLAG_TONE[flag.tone]}`}>
                          {flag.text}
                        </p>
                      ))}

                      {next && (
                        <button
                          type="button"
                          data-testid={`board-card-next-${id}`}
                          onClick={() => moveOrder(order, next.status)}
                          disabled={isUpdating}
                          className={`${PRIMARY_BUTTON} mt-2.5 w-full`}
                        >
                          {isUpdating ? 'Saving…' : next.label}
                        </button>
                      )}
                    </article>
                  );
                })}

                {col.id === 'completed' && (hidden > 0 || (showAllDone && !filterQuery.trim() && all.length > shownInDone(all, false, '').length)) && (
                  <button
                    type="button"
                    data-testid="board-done-toggle"
                    onClick={() => setShowAllDone((v) => !v)}
                    className="min-h-[44px] rounded-xl text-[13.5px] font-medium text-[#7A5D33] underline underline-offset-4 cursor-pointer"
                  >
                    {hidden > 0 ? `Show all ${all.length}` : 'Show only the latest'}
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {detailsOrder && (
        <BoardOrderDetails
          order={detailsOrder}
          bagName={bagNameOf(detailsOrder)}
          isBusy={savingIds.includes(String(detailsOrder.id))}
          canCloseWithEscape={!anotherPopupIsOpen}
          onClose={closeDetails}
          onMove={async (step) => {
            closeDetails();
            await moveOrder(detailsOrder, step.status);
          }}
          onEmail={() => setEmailOrder(detailsOrder)}
          onOpenRecordPayment={setRecordPaymentOrder}
          onOpenBalanceLink={setBalanceLinkOrder}
          onOpenPrintInvoice={setPrintInvoiceOrder}
          onOpenShippingLabel={setShippingLabelOrder}
          onOpenEditOrder={setEditOrderTarget}
          onOrderUpdated={applyUpdatedOrder}
        />
      )}

      {/* These open over the order's details, so they come after it. */}
      <RecordPaymentModal order={recordPaymentOrder} onClose={() => setRecordPaymentOrder(null)} onPaymentRecorded={applyUpdatedOrder} />
      <SendBalanceLinkModal order={balanceLinkOrder} onClose={() => setBalanceLinkOrder(null)} onLinkCreated={applyUpdatedOrder} />
      <ShippingLabelModal order={shippingLabelOrder} onClose={() => setShippingLabelOrder(null)} />
      <PrintableOrderInvoiceModal order={printInvoiceOrder} onClose={() => setPrintInvoiceOrder(null)} />
      <EditOrderModal order={editOrderTarget} onClose={() => setEditOrderTarget(null)} onOrderUpdated={applyUpdatedOrder} />
      {emailOrder && <EmailCustomerModal orders={[emailOrder]} customerName={emailOrder.customerName} onClose={() => setEmailOrder(null)} />}
    </div>
  );
}

interface BoardOrderDetailsProps {
  order: any;
  bagName: string;
  isBusy: boolean;
  canCloseWithEscape: boolean;
  onClose: () => void;
  onMove: (step: BoardStep) => void;
  onEmail: () => void;
  onOpenRecordPayment: (order: any) => void;
  onOpenBalanceLink: (order: any) => void;
  onOpenPrintInvoice: (order: any) => void;
  onOpenShippingLabel: (order: any) => void;
  onOpenEditOrder: (order: any) => void;
  onOrderUpdated: (order: any) => void;
}

/** Everything about one order that the slim card leaves out. */
function BoardOrderDetails({
  order,
  bagName,
  isBusy,
  canCloseWithEscape,
  onClose,
  onMove,
  onEmail,
  onOpenRecordPayment,
  onOpenBalanceLink,
  onOpenPrintInvoice,
  onOpenShippingLabel,
  onOpenEditOrder,
  onOrderUpdated,
}: BoardOrderDetailsProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  useBodyScrollLock(true);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!canCloseWithEscape) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [canCloseWithEscape, onClose]);

  const pickup = isPickupOrder(order);
  const next = boardNextStep(order);
  const previous = boardPreviousStep(order);
  const email = String(order.customerEmail || (String(order.customerContact || '').includes('@') ? order.customerContact : '') || '').trim();
  const contact = email || String(order.customerContact || order.customerPhone || '').trim();
  const address = String(order.shippingAddress || '').trim();
  const hardware = order.hardwareColor && order.hardwareColor !== 'None' ? String(order.hardwareColor) : '';
  const facts: [string, React.ReactNode][] = [
    ['Status', String(order.status || 'Placed')],
    ['Delivery', pickup ? 'Pickup at the studio' : address ? `Shipping to ${address}` : 'Shipping'],
  ];
  if (hardware) facts.push(['Hardware', hardware]);
  if (order.isGift) facts.push(['Gift', order.giftNote ? `Gift wrap, with this note: “${String(order.giftNote)}”` : 'Gift wrap and a note']);
  if (order.notes) facts.push(['Notes', String(order.notes)]);

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/50 flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="board-details-title"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-[#FCFAF6] w-full max-w-lg rounded-t-2xl sm:rounded-2xl max-h-[92vh] flex flex-col overflow-hidden" data-testid="board-details">
        <div className="px-5 py-4 border-b border-stone-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 id="board-details-title" className="font-serif text-xl text-stone-900 break-words">
              {bagName}
            </h3>
            <p className="text-[13.5px] text-[#6E655C] mt-0.5">
              {boardWho(order)}, {boardPrice(order)}
            </p>
          </div>
          <button
            type="button"
            ref={closeRef}
            onClick={onClose}
            className="w-11 h-11 rounded-full border border-stone-200 flex items-center justify-center shrink-0 cursor-pointer [@media(hover:hover)]:hover:bg-stone-100"
            aria-label="Close"
            data-testid="board-details-close"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
          {contact && (
            <div className="flex items-center justify-between gap-3 mb-3">
              <span className="min-w-0 break-all text-sm text-[#1C1814]">{contact}</span>
              {email && (
                <button
                  type="button"
                  onClick={onEmail}
                  data-testid="board-details-email"
                  className="shrink-0 min-h-[44px] px-3.5 inline-flex items-center gap-2 rounded-xl border border-stone-300 text-sm font-medium text-[#1C1814] cursor-pointer [@media(hover:hover)]:hover:bg-stone-100"
                >
                  <Mail size={15} />
                  <span>Email</span>
                </button>
              )}
            </div>
          )}

          <dl className="text-sm grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5">
            {facts.map(([label, value]) => (
              <React.Fragment key={label}>
                <dt className="text-[#6E655C]">{label}</dt>
                <dd className="text-[#1C1814] break-words whitespace-pre-line">{value}</dd>
              </React.Fragment>
            ))}
          </dl>

          <OrderPaymentSummary
            order={order}
            onOpenRecordPayment={onOpenRecordPayment}
            onOpenBalanceLink={onOpenBalanceLink}
            onOpenPrintInvoice={onOpenPrintInvoice}
            onOpenShippingLabel={onOpenShippingLabel}
            onOpenEditOrder={onOpenEditOrder}
            onOrderUpdated={onOrderUpdated}
          />
        </div>

        {(next || previous) && (
          <div className="px-5 py-3 border-t border-stone-200 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
            {previous ? (
              <button
                type="button"
                onClick={() => onMove(previous)}
                disabled={isBusy}
                data-testid="board-details-previous"
                className="min-h-[44px] px-3 rounded-xl text-sm text-[#6E655C] underline underline-offset-4 cursor-pointer disabled:opacity-60"
              >
                {previous.label}
              </button>
            ) : (
              <span />
            )}
            {next && (
              <button type="button" onClick={() => onMove(next)} disabled={isBusy} data-testid="board-details-next" className={PRIMARY_BUTTON}>
                {next.label}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
