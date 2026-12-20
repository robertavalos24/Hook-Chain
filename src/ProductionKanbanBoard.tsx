import React, { useState, useEffect } from 'react';
import { isOrderFinished } from './lib/orderStatus';
import EmailCustomerModal from './components/EmailCustomerModal';
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  Truck,
  Package,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  Mail,
  User,
  MapPin,
  DollarSign,
  Calendar,
  Layers,
  ArrowRight,
  ExternalLink,
  ShieldCheck,
  RefreshCw,
  MoreVertical
} from 'lucide-react';
import { FirestoreOrderRecord, updateOrderFirestoreStatus } from './lib/firebase';
import { applyOrderPaymentFields, normalizeOrderPayments } from './lib/orderPayments';
import {
  OrderPaymentSummary,
  RecordPaymentModal,
  SendBalanceLinkModal,
  EditOrderModal,
} from './components/OrderPaymentActions';
import { PrintableOrderInvoiceModal } from './components/PrintableOrderInvoiceModal';
import { ShippingLabelModal } from './components/ShippingLabelModal';

export type KanbanColumnId = 'pending' | 'in_production' | 'ready_fulfillment' | 'completed';

export interface KanbanColumnConfig {
  id: KanbanColumnId;
  title: string;
  subtitle: string;
  badgeColor: string;
  accentBorder: string;
  bgTint: string;
  icon: React.ReactNode;
  allowedStatuses: string[];
  nextStatus: string;
  nextStatusLabel: string;
  prevStatus?: string;
  prevStatusLabel?: string;
}

const KANBAN_COLUMNS: KanbanColumnConfig[] = [
  {
    id: 'pending',
    title: 'Pending & Sourced',
    subtitle: 'New commissions & reservations awaiting hook schedule',
    badgeColor: 'bg-amber-100 text-amber-900 border-amber-300',
    accentBorder: 'border-amber-400',
    bgTint: 'bg-amber-50/40',
    icon: <Clock size={16} className="text-amber-700" />,
    allowedStatuses: ['placed', 'pending', 'new', 'paid in full', 'paid', 'deposit paid', 'deposit_paid', 'reserved', 'waitlist'],
    nextStatus: 'Crocheting',
    nextStatusLabel: 'Start Crocheting'
  },
  {
    id: 'in_production',
    title: 'In Production',
    subtitle: 'Active craftsmanship on hook in Dallas studio',
    badgeColor: 'bg-teal-100 text-teal-900 border-teal-300',
    accentBorder: 'border-[#7A5D33]',
    bgTint: 'bg-teal-50/30',
    icon: <Sparkles size={16} className="text-[#7A5D33]" />,
    allowedStatuses: ['crocheting', 'in progress', 'crafting', 'on hook'],
    nextStatus: 'Pickup', // Or dynamically decided based on shipping vs pickup
    nextStatusLabel: 'Mark Ready',
    prevStatus: 'Placed',
    prevStatusLabel: 'Back to Pending'
  },
  {
    id: 'ready_fulfillment',
    title: 'Ready for Pickup / Shipped',
    subtitle: 'Packaged heirloom ready for studio pickup or courier dispatch',
    badgeColor: 'bg-sky-100 text-sky-900 border-sky-300',
    accentBorder: 'border-sky-500',
    bgTint: 'bg-sky-50/40',
    icon: <Package size={16} className="text-sky-700" />,
    allowedStatuses: ['pickup', 'shipped', 'ready for pickup', 'dispatched', 'in transit', 'ready'],
    nextStatus: 'Paid & Complete',
    nextStatusLabel: 'Settle & Complete',
    prevStatus: 'Crocheting',
    prevStatusLabel: 'Back to Hook'
  },
  {
    id: 'completed',
    title: 'Completed & Delivered',
    subtitle: 'Handcrafted heirloom delivered & order settled',
    badgeColor: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    accentBorder: 'border-emerald-500',
    bgTint: 'bg-emerald-50/30',
    icon: <CheckCircle2 size={16} className="text-emerald-700" />,
    allowedStatuses: ['completed', 'paid & complete', 'fulfilled', 'unpaid & complete', 'picked up', 'delivered'],
    nextStatus: '',
    nextStatusLabel: '',
    prevStatus: 'Pickup',
    prevStatusLabel: 'Reopen Order'
  }
];

export interface ProductionKanbanBoardProps {
  orders: FirestoreOrderRecord[];
  onOrderUpdated?: (orderId: string, newStatus: string) => void;
  onOrderPaymentUpdated?: (updatedOrder: any) => void;
  onSelectOrder?: (order: FirestoreOrderRecord) => void;
}

export function ProductionKanbanBoard({
  orders,
  onOrderUpdated,
  onOrderPaymentUpdated,
  onSelectOrder
}: ProductionKanbanBoardProps) {
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [filterQuery, setFilterQuery] = useState('');
  const [draggedOrderId, setDraggedOrderId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<KanbanColumnId | null>(null);
  const [recordPaymentOrder, setRecordPaymentOrder] = useState<any | null>(null);
  const [balanceLinkOrder, setBalanceLinkOrder] = useState<any | null>(null);
  const [printInvoiceOrder, setPrintInvoiceOrder] = useState<any | null>(null);
  const [shippingLabelOrder, setShippingLabelOrder] = useState<any | null>(null);
  const [editOrderTarget, setEditOrderTarget] = useState<any | null>(null);
  const [emailOrder, setEmailOrder] = useState<any | null>(null);
  const [localOrderOverrides, setLocalOrderOverrides] = useState<Record<string, any>>({});

  useEffect(() => {
    setLocalOrderOverrides({});
  }, [orders]);

  const mergedOrders = orders.map((o) =>
    applyOrderPaymentFields(
      localOrderOverrides[o.id] ? { ...o, ...localOrderOverrides[o.id] } : o
    )
  );

  // Helper to categorize orders into columns
  const mapOrderToColumn = (order: FirestoreOrderRecord): KanbanColumnId => {
    const status = (order.status || '').toLowerCase().trim();
    const delivery = (order.deliveryMethod || '').toLowerCase().trim();

    // 1. Completed
    // "Paid & Complete" means delivered or picked up. "Paid In Full" only means paid (still to make).
    if (isOrderFinished(status) || status.includes('complete')) {
      return 'completed';
    }

    // 2. Ready for Pickup / Shipped
    if (
      status === 'pickup' ||
      status === 'shipped' ||
      status.includes('ready') ||
      status.includes('transit') ||
      status.includes('dispatch')
    ) {
      return 'ready_fulfillment';
    }

    // 3. In Production
    if (
      status === 'crocheting' ||
      status === 'in progress' ||
      status.includes('craft') ||
      status.includes('hook')
    ) {
      return 'in_production';
    }

    // 4. Default to pending
    return 'pending';
  };

  // Group filtered orders
  const filteredOrders = mergedOrders.filter((o) => {
    if (!filterQuery.trim()) return true;
    const q = filterQuery.toLowerCase();
    return (
      (o.id && o.id.toLowerCase().includes(q)) ||
      (o.customerName && o.customerName.toLowerCase().includes(q)) ||
      (o.customerEmail && o.customerEmail.toLowerCase().includes(q)) ||
      (o.recipeName && o.recipeName.toLowerCase().includes(q)) ||
      (o.model && o.model.toLowerCase().includes(q)) ||
      (o.bagName && o.bagName.toLowerCase().includes(q)) ||
      (o.yarnColorName && o.yarnColorName.toLowerCase().includes(q))
    );
  });

  const columnsMap: Record<KanbanColumnId, FirestoreOrderRecord[]> = {
    pending: [],
    in_production: [],
    ready_fulfillment: [],
    completed: []
  };

  filteredOrders.forEach((ord) => {
    const colId = mapOrderToColumn(ord);
    if (columnsMap[colId]) {
      columnsMap[colId].push(ord);
    }
  });

  // Handle direct Firestore state advance
  const handleAdvanceStatus = async (order: FirestoreOrderRecord, targetStatus: string) => {
    if (updatingOrderId) return;
    setUpdatingOrderId(order.id);
    try {
      if (onOrderUpdated) {
        await onOrderUpdated(order.id, targetStatus);
      } else {
        await updateOrderFirestoreStatus(order.id, targetStatus);
      }
    } catch (err) {
      console.error('Failed to advance order status:', err);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  // Drag and Drop handlers
  const handleDragStart = (e: React.DragEvent, orderId: string) => {
    e.dataTransfer.setData('text/plain', orderId);
    setDraggedOrderId(orderId);
  };

  const handleDragOver = (e: React.DragEvent, colId: KanbanColumnId) => {
    e.preventDefault();
    if (dragOverCol !== colId) {
      setDragOverCol(colId);
    }
  };

  const handleDragLeave = (e: React.DragEvent, colId: KanbanColumnId) => {
    if (dragOverCol === colId) {
      setDragOverCol(null);
    }
  };

  const handleDrop = async (e: React.DragEvent, colId: KanbanColumnId) => {
    e.preventDefault();
    setDragOverCol(null);
    const orderId = e.dataTransfer.getData('text/plain') || draggedOrderId;
    if (!orderId) return;

    const targetOrder = orders.find((o) => o.id === orderId);
    if (!targetOrder) return;

    // Pick appropriate new status based on target column
    let newStatus = 'Placed';
    if (colId === 'pending') {
      newStatus = 'Placed';
    } else if (colId === 'in_production') {
      newStatus = 'Crocheting';
    } else if (colId === 'ready_fulfillment') {
      newStatus = (targetOrder.deliveryMethod || '').toLowerCase() === 'shipping' ? 'Shipped' : 'Pickup';
    } else if (colId === 'completed') {
      newStatus = 'Paid & Complete';
    }

    if (targetOrder.status !== newStatus) {
      await handleAdvanceStatus(targetOrder, newStatus);
    }
    setDraggedOrderId(null);
  };

  return (
    <div className="space-y-6">
      {/* Top Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 sm:p-5 rounded-2xl border border-stone-200 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-[#FAF8F5] border border-stone-200 rounded-lg text-sm">
              📋
            </span>
            <h3 className="font-serif font-bold text-lg text-[#1C1917]">
              Artisan Production Kanban Board
            </h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-teal-50 text-[#7A5D33] border border-teal-200 font-semibold">
              Live Firestore Sync
            </span>
          </div>
          <p className="text-xs text-stone-500 mt-1">
            Real-time visual tracking of bespoke commissions and ready-made orders from intake to final stitch and dispatch.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative w-full sm:w-64">
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Search patron, model, ID..."
              className="w-full pl-3 pr-8 py-2 bg-[#FAF8F5] border border-stone-200 rounded-xl text-xs focus:outline-none focus:border-[#7A5D33] transition-colors"
            />
            {filterQuery && (
              <button
                onClick={() => setFilterQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-stone-400 hover:text-stone-700"
              >
                ✕
              </button>
            )}
          </div>
          <div className="text-xs font-mono text-stone-400 whitespace-nowrap hidden lg:block">
            {filteredOrders.length} order{filteredOrders.length === 1 ? '' : 's'} tracked
          </div>
        </div>
      </div>

      {/* Responsive Kanban Columns Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-start">
        {KANBAN_COLUMNS.map((col) => {
          const colOrders = columnsMap[col.id];
          const isOver = dragOverCol === col.id;

          return (
            <div
              key={col.id}
              onDragOver={(e) => handleDragOver(e, col.id)}
              onDragLeave={(e) => handleDragLeave(e, col.id)}
              onDrop={(e) => handleDrop(e, col.id)}
              className={`rounded-2xl border transition-all duration-200 flex flex-col min-h-[560px] ${
                isOver
                  ? 'border-[#7A5D33] bg-teal-50/40 ring-2 ring-[#7A5D33]/20'
                  : 'border-stone-200 bg-[#FAF8F5]'
              }`}
            >
              {/* Column Header */}
              <div className="p-4 border-b border-stone-200 bg-white rounded-t-2xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {col.icon}
                    <h4 className="font-serif font-bold text-sm text-[#1C1917] tracking-tight">
                      {col.title}
                    </h4>
                  </div>
                  <span
                    className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${col.badgeColor}`}
                  >
                    {colOrders.length}
                  </span>
                </div>
                <p className="text-[11px] text-stone-500 mt-1 leading-snug font-light">
                  {col.subtitle}
                </p>
              </div>

              {/* Order Cards Container */}
              <div className="p-3.5 space-y-3.5 flex-1 overflow-y-auto max-h-[75vh]">
                {colOrders.length === 0 ? (
                  <div className="py-12 px-4 text-center rounded-xl border border-dashed border-stone-300 text-stone-400 text-xs">
                    <p className="font-serif italic">No orders currently in this stage.</p>
                    <p className="text-[10px] text-stone-400 mt-1 font-mono">
                      Drag orders here or advance from preceding columns.
                    </p>
                  </div>
                ) : (
                  colOrders.map((order) => {
                    const isUpdating = updatingOrderId === order.id;
                    const paymentSummary = normalizeOrderPayments(order);
                    const price = paymentSummary.total;

                    const title =
                      order.recipeName ||
                      order.model ||
                      order.bagName ||
                      order.bagTitle ||
                      'Bespoke Commission';

                    const colorway =
                      order.yarnColorName ||
                      order.selectedColor ||
                      order.color ||
                      'Atelier Standard';

                    const isShipping =
                      (order.deliveryMethod || '').toLowerCase() === 'shipping';

                    return (
                      <div
                        key={order.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, order.id)}
                        className={`bg-white rounded-xl border p-4 shadow-2xs hover:shadow-sm transition-all duration-200 cursor-grab active:cursor-grabbing group relative ${
                          isUpdating
                            ? 'opacity-60 pointer-events-none'
                            : 'border-stone-200 hover:border-stone-400'
                        }`}
                      >
                        {/* Order Header / Identifier */}
                        <div className="flex items-start justify-between gap-2 mb-2.5">
                          <div className="min-w-0 flex-1">
                            <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400 block truncate">
                              #{order.id.slice(-8).toUpperCase()}
                            </span>
                            <h5 className="font-serif font-bold text-sm text-[#1C1917] leading-tight mt-0.5 break-words">
                              {title}
                            </h5>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-xs font-mono font-bold text-[#1C1917] block">
                              ${price.toFixed(2)}
                            </span>
                            <span className="text-[9px] uppercase tracking-widest text-[#7A5D33] font-mono whitespace-nowrap">
                              {order.tenderType === 'STUDIO_RESERVATION'
                                ? 'Reserved'
                                : order.tenderType === 'SQUARE_CARD'
                                ? 'Square Card'
                                : 'Settled'}
                            </span>
                          </div>
                        </div>

                        {/* Patron Information */}
                        <div className="bg-[#FAF8F5] p-2.5 rounded-lg border border-stone-100 text-xs space-y-1 mb-3">
                          <div className="flex items-center gap-1.5 font-medium text-stone-800">
                            <User size={12} className="text-stone-400 shrink-0" />
                            <span className="truncate max-w-[190px]" title={order.customerName || 'Anonymous Collector'}>
                              {order.customerName || 'Anonymous Collector'}
                            </span>
                            {(order as any).isGift && (
                              <span className="ml-auto shrink-0 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                Gift
                              </span>
                            )}
                          </div>

                          {(order.customerEmail || order.customerContact) && (
                            <div className="flex items-center justify-between text-[11px] text-stone-500 font-mono gap-1">
                              <span className="truncate max-w-[170px]" title={order.customerEmail || order.customerContact}>
                                {order.customerEmail || order.customerContact}
                              </span>
                              {order.customerEmail && (
                                <a
                                  href="#"
                                  className="text-[#7A5D33] hover:underline p-0.5 shrink-0"
                                  title="Email this customer"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setEmailOrder(order);
                                  }}
                                >
                                  <Mail size={12} />
                                </a>
                              )}
                            </div>
                          )}

                          <div className="flex items-center justify-between pt-1 border-t border-stone-200/60 text-[10px] font-mono text-stone-500 flex-wrap gap-1">
                            <span className="flex items-center gap-1 shrink-0">
                              {isShipping ? (
                                <Truck size={11} className="text-sky-600" />
                              ) : (
                                <MapPin size={11} className="text-emerald-600" />
                              )}
                              <span>{isShipping ? 'Courier Delivery' : 'Studio Pickup (Dallas)'}</span>
                            </span>
                            <span className="text-[#7A5D33] font-medium break-words">
                              {colorway}
                              {order.hardwareColor && order.hardwareColor !== 'None' ? ` • ${order.hardwareColor}` : ''}
                            </span>
                          </div>
                        </div>

                        {/* Notes if present */}
                        {order.notes && (
                          <p className="text-[11px] text-stone-500 italic mb-3 line-clamp-2 break-words bg-stone-50 p-2 rounded border border-stone-100">
                            &ldquo;{order.notes}&rdquo;
                          </p>
                        )}

                        {/* Unified Order Payment Status, Balance Warning & Actions */}
                        <div className="mb-3">
                          <OrderPaymentSummary
                            order={order}
                            onOpenRecordPayment={(ord) => setRecordPaymentOrder(ord)}
                            onOpenBalanceLink={(ord) => setBalanceLinkOrder(ord)}
                            onOpenPrintInvoice={(ord) => setPrintInvoiceOrder(ord)}
                            onOpenShippingLabel={(ord) => setShippingLabelOrder(ord)}
                            onOpenEditOrder={(ord) => setEditOrderTarget(ord)}
                          />
                        </div>

                        {/* Interactive Action Bar */}
                        <div className="pt-2 border-t border-stone-100 flex items-center justify-between gap-2">
                          {/* Backward Action */}
                          {col.prevStatus ? (
                            <button
                              type="button"
                              onClick={() => handleAdvanceStatus(order, col.prevStatus!)}
                              disabled={isUpdating}
                              title={col.prevStatusLabel}
                              className="px-2.5 py-1.5 rounded-lg border border-stone-200 text-stone-500 hover:text-stone-900 hover:bg-stone-100 text-[10px] font-mono uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <ChevronLeft size={12} />
                              <span className="hidden sm:inline">Back</span>
                            </button>
                          ) : (
                            <div />
                          )}

                          {/* Forward Action */}
                          {col.nextStatus ? (
                            <button
                              type="button"
                              onClick={() => {
                                // Dynamic next status: if moving from in_production to ready, respect delivery method
                                let nextTarget = col.nextStatus;
                                if (col.id === 'in_production') {
                                  nextTarget = isShipping ? 'Shipped' : 'Pickup';
                                }
                                handleAdvanceStatus(order, nextTarget);
                              }}
                              disabled={isUpdating}
                              className="px-3 py-1.5 rounded-lg bg-[#1C1917] hover:bg-[#7A5D33] text-[#FAF8F5] text-[10px] font-mono uppercase tracking-wider font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ml-auto shadow-xs active:scale-[0.98]"
                            >
                              {isUpdating ? (
                                <>
                                  <RefreshCw size={11} className="animate-spin" />
                                  <span>Syncing...</span>
                                </>
                              ) : (
                                <>
                                  <span>{col.nextStatusLabel}</span>
                                  <ChevronRight size={12} />
                                </>
                              )}
                            </button>
                          ) : (
                            <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-700 font-semibold flex items-center gap-1 ml-auto">
                              <ShieldCheck size={13} />
                              <span>Complete</span>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Record Payment Modal */}
      <RecordPaymentModal
        order={recordPaymentOrder}
        onClose={() => setRecordPaymentOrder(null)}
        onPaymentRecorded={(updatedOrder) => {
          if (updatedOrder && updatedOrder.id) {
            setLocalOrderOverrides((prev) => ({
              ...prev,
              [updatedOrder.id]: updatedOrder,
            }));
          }
          if (onOrderPaymentUpdated) {
            onOrderPaymentUpdated(updatedOrder);
          }
        }}
      />

      {/* Send Balance Link Modal */}
      <SendBalanceLinkModal
        order={balanceLinkOrder}
        onClose={() => setBalanceLinkOrder(null)}
        onLinkCreated={(updatedOrder) => {
          if (updatedOrder && updatedOrder.id) {
            setLocalOrderOverrides((prev) => ({
              ...prev,
              [updatedOrder.id]: updatedOrder,
            }));
          }
          if (onOrderPaymentUpdated) {
            onOrderPaymentUpdated(updatedOrder);
          }
        }}
      />

      {/* Printable Shipping (Address) Label */}
      <ShippingLabelModal
        order={shippingLabelOrder}
        onClose={() => setShippingLabelOrder(null)}
      />

      {/* Printable Invoice / Receipt Modal */}
      <PrintableOrderInvoiceModal
        order={printInvoiceOrder}
        onClose={() => setPrintInvoiceOrder(null)}
      />

      {/* Edit Order / Adjust Final Price Modal */}
      <EditOrderModal
        order={editOrderTarget}
        onClose={() => setEditOrderTarget(null)}
        onOrderUpdated={(updatedOrder) => {
          if (updatedOrder && updatedOrder.id) {
            setLocalOrderOverrides((prev) => ({
              ...prev,
              [updatedOrder.id]: updatedOrder,
            }));
          }
          if (onOrderPaymentUpdated) {
            onOrderPaymentUpdated(updatedOrder);
          }
        }}
      />
      {emailOrder && <EmailCustomerModal orders={[emailOrder]} customerName={emailOrder.customerName} onClose={() => setEmailOrder(null)} />}
    </div>
  );
}
