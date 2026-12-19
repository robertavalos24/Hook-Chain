import * as React from 'react';
import { useState, useMemo, useEffect } from "react";
import * as ReactDOM from "react-dom/client";
import { MoreHorizontal, Pencil, DollarSign, Printer, Mail, Trash2 } from "lucide-react";
import { applyOrderPaymentFields, normalizeOrderPayments, OrderPaymentEntry, OrderPaymentStatus } from "./lib/orderPayments";
import {
  RecordPaymentModal,
  SendBalanceLinkModal,
  EditOrderModal,
  ResendConfirmationEmailModal,
  OrderTrackingAndPickupControl,
} from "./components/OrderPaymentActions";
import { PrintableOrderInvoiceModal } from "./components/PrintableOrderInvoiceModal";
import OrderQuickActions from "./components/OrderQuickActions";

export interface OrderItem {
  id: string;
  customerName?: string;
  customerContact?: string;
  customerEmail?: string;
  status: string;
  deliveryMethod?: "shipping" | "pickup" | string;
  shippingFee?: number;
  shippingAddress?: string;
  recipeId?: string;
  yarnColorName?: string;
  customPrice?: number;
  date?: string;
  notes?: string;
  isReservation?: boolean;
  isCheckoutHold?: boolean;
  actualMaterials?: Array<{ materialId: string; quantity: number }>;
  source?: string;
  total?: number;
  payments?: OrderPaymentEntry[];
  amountPaid?: number;
  balanceDue?: number;
  paymentStatus?: OrderPaymentStatus;
  hardwareColor?: string;
  [key: string]: any;
}

export interface OrderStatusDashboardProps {
  orders?: OrderItem[];
  onNavigate?: (tab: string) => void;
  onSelectOrder?: (orderId: string) => void;
  onOrderPaymentUpdated?: (updatedOrder: any) => void;
  onDeleteOrder?: (order: any) => void;
  onSetStatus?: (orderId: string, status: string) => void | Promise<void>;
  onPrintLabel?: (order: any) => void;
}

function resolveOrderItemLabel(order: OrderItem): string {
  const rawModel = String(
    order.bagName || order.recipeName || order.model || order.baseModel || order.recipeId || ""
  ).trim();
  const modelLookup: Record<string, string> = {
    r1789075804432: "Sam Clutch",
    r1787629928760: "Chelsea",
    r1787630005249: "Chelsea Double",
    r1787639130670: "Chelsea Mini",
    "recipe-custom-1789791904605": "Ella B",
    r1787629292060: "Chelsea",
    r1787630717232: "Chelsea",
    r1787629183219: "Chelsea",
    r1787629226507: "Chelsea Mini",
    r1787632058688: "Sam Clutch",
    "test-bag-123": "Sam Clutch",
  };
  let model = modelLookup[rawModel] || rawModel;
  if (!model || /^r\d+|^m\d+|^recipe-|^mat_|^id_/.test(model)) {
    const text = `${order.notes || ""} ${order.description || ""}`.toLowerCase();
    if (text.includes("sam clutch")) model = "Sam Clutch";
    else if (text.includes("chelsea double")) model = "Chelsea Double";
    else if (text.includes("chelsea mini")) model = "Chelsea Mini";
    else if (text.includes("chelsea")) model = "Chelsea";
    else if (text.includes("ella b")) model = "Ella B";
    else model = "Bespoke Piece";
  }
  const rawColor = String(order.yarnColorName || order.yarnColor || order.color || "")
    .replace(/\s*\([\d.]+\s*(?:skeins?|pieces?)\)/i, "")
    .trim();
  return rawColor ? `${model} · ${rawColor}` : model;
}

export function OrderStatusDashboard({
  orders = [],
  onNavigate,
  onSelectOrder,
  onOrderPaymentUpdated,
  onDeleteOrder,
  onSetStatus,
  onPrintLabel,
}: OrderStatusDashboardProps) {
  const [selectedStage, setSelectedStage] = useState<string | null>(null);
  const [recordPaymentOrder, setRecordPaymentOrder] = useState<any | null>(null);
  const [balanceLinkOrder, setBalanceLinkOrder] = useState<any | null>(null);
  const [printInvoiceOrder, setPrintInvoiceOrder] = useState<any | null>(null);
  const [editOrderTarget, setEditOrderTarget] = useState<any | null>(null);
  const [resendConfirmationOrder, setResendConfirmationOrder] = useState<any | null>(null);
  const [openMenuOrderId, setOpenMenuOrderId] = useState<string | null>(null);
  const [localOrderOverrides, setLocalOrderOverrides] = useState<Record<string, any>>({});

  useEffect(() => {
    setLocalOrderOverrides({});
  }, [orders]);

  useEffect(() => {
    if (!openMenuOrderId) return;
    const closeMenu = () => setOpenMenuOrderId(null);
    window.addEventListener("click", closeMenu);
    return () => window.removeEventListener("click", closeMenu);
  }, [openMenuOrderId]);

  // Effective orders strictly from live atelier registry merged with any immediate payment updates
  const currentOrders = useMemo(() => {
    return (orders || []).map((o) =>
      applyOrderPaymentFields(
        localOrderOverrides[o.id] ? { ...o, ...localOrderOverrides[o.id] } : o
      )
    );
  }, [orders, localOrderOverrides]);

  // Categorize order into one of the key studio stages
  const getOrderStage = (order: OrderItem): "Placed" | "Crocheting" | "Shipped" | "Pickup" | "Delayed" => {
    const status = (order.status || "").toLowerCase().trim();
    const delivery = (order.deliveryMethod || "").toLowerCase().trim();

    if (status === "crocheting" || status === "in progress" || status.includes("crochet")) {
      return "Crocheting";
    }
    if (status === "delayed" || status === "on hold") {
      return "Delayed";
    }
    if (status === "picked up") {
      return "Pickup";
    }
    if (status === "shipped") {
      return "Shipped";
    }
    if (
      status === "paid & complete" ||
      status === "completed" ||
      status === "unpaid & complete" ||
      status === "unpaid complete" ||
      status === "fulfilled"
    ) {
      if (delivery === "pickup" || delivery.includes("pick")) {
        return "Pickup";
      }
      return "Shipped";
    }
    if (status === "placed" || status === "pending" || status === "new") {
      if (delivery === "pickup" && (order.isReservation || order.isCheckoutHold)) {
        return "Pickup";
      }
      return "Placed";
    }
    if (delivery === "pickup") return "Pickup";
    if (delivery === "shipping") return "Shipped";
    return "Placed";
  };

  // Compute stage aggregates
  const stageStats = useMemo(() => {
    const stats: Record<string, { count: number; totalValue: number; orders: OrderItem[] }> = {
      Placed: { count: 0, totalValue: 0, orders: [] },
      Crocheting: { count: 0, totalValue: 0, orders: [] },
      Shipped: { count: 0, totalValue: 0, orders: [] },
      Pickup: { count: 0, totalValue: 0, orders: [] },
      Delayed: { count: 0, totalValue: 0, orders: [] },
    };

    currentOrders.forEach(order => {
      const stage = getOrderStage(order);
      if (stats[stage]) {
        stats[stage].count++;
        const paymentNorm = normalizeOrderPayments(order);
        stats[stage].totalValue += paymentNorm.total;
        stats[stage].orders.push(order);
      }
    });

    return stats;
  }, [currentOrders]);

  const chartData = useMemo(() => [
    {
      stage: "Placed",
      displayName: "Placed",
      count: stageStats.Placed.count,
      totalValue: stageStats.Placed.totalValue,
      color: "#7C3AED",
      badgeClass: "bg-purple-50 text-purple-900 border-purple-200/80",
    },
    {
      stage: "Crocheting",
      displayName: "Crocheting",
      count: stageStats.Crocheting.count,
      totalValue: stageStats.Crocheting.totalValue,
      color: "#D97706",
      badgeClass: "bg-amber-50 text-amber-900 border-amber-200/80",
    },
    {
      stage: "Shipped",
      displayName: "Shipped",
      count: stageStats.Shipped.count,
      totalValue: stageStats.Shipped.totalValue,
      color: "#0284C7",
      badgeClass: "bg-sky-50 text-sky-900 border-sky-200/80",
    },
    {
      stage: "Pickup",
      displayName: "Pickup",
      count: stageStats.Pickup.count,
      totalValue: stageStats.Pickup.totalValue,
      color: "#059669",
      badgeClass: "bg-emerald-50 text-emerald-900 border-emerald-200/80",
    },
    {
      stage: "Delayed",
      displayName: "Delayed",
      count: stageStats.Delayed.count,
      totalValue: stageStats.Delayed.totalValue,
      color: "#E11D48",
      badgeClass: "bg-rose-50 text-rose-900 border-rose-200/80",
    },
  ], [stageStats]);

  const totalOrdersCount = currentOrders.length;

  // Filtered orders list based on selected stage (up to 5 recent rows)
  const filteredOrders = useMemo(() => {
    const baseList = !selectedStage ? currentOrders : (stageStats[selectedStage]?.orders || []);
    return baseList.slice(0, 5);
  }, [currentOrders, selectedStage, stageStats]);

  return (
    <div id="order-status-dashboard" className="space-y-8">
      {/* Compact Pipeline Strip: Placed, Crocheting, Shipped, Pickup, Delayed */}
      <div className="bg-white rounded-2xl border border-stone-200/70 p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-serif font-bold text-[#1C1917]">
              Production Pipeline
            </h3>
            <span className="text-xs font-mono text-stone-400">
              {totalOrdersCount} {totalOrdersCount === 1 ? "order" : "orders"}
            </span>
          </div>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate("kanban")}
              className="min-h-[44px] px-2 text-xs font-mono font-medium text-stone-600 hover:text-[#1C1917] transition-colors cursor-pointer"
            >
              Production Kanban &rarr;
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {chartData.map((item) => {
            const isSelected = selectedStage === item.stage;
            return (
              <button
                key={item.stage}
                type="button"
                onClick={() => setSelectedStage(isSelected ? null : item.stage)}
                className={`min-h-[44px] px-4 py-3.5 rounded-xl text-left transition-all cursor-pointer flex items-center justify-between ${
                  isSelected
                    ? "bg-[#1C1917] text-white shadow-xs"
                    : "bg-[#FAF8F5] hover:bg-stone-100/80 text-[#1C1917]"
                }`}
              >
                <div>
                  <div className={`text-xs font-medium ${isSelected ? "text-stone-300" : "text-stone-500"}`}>
                    {item.displayName}
                  </div>
                  <div className={`text-2xl font-serif font-bold mt-0.5 leading-none ${isSelected ? "text-white" : "text-[#1C1917]"}`}>
                    {item.count}
                  </div>
                </div>
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Recent Orders (Simple 5-row list) */}
      <div className="bg-white rounded-2xl border border-stone-200/70 p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-serif font-bold text-[#1C1917]">
              {selectedStage ? `Recent orders · ${selectedStage}` : "Recent orders"}
            </h3>
            {selectedStage && (
              <button
                type="button"
                onClick={() => setSelectedStage(null)}
                className="min-h-[44px] px-2 text-xs font-mono text-stone-500 hover:text-[#1C1917] underline cursor-pointer"
              >
                Clear filter
              </button>
            )}
          </div>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate("orders")}
              className="min-h-[44px] px-2 text-xs font-mono font-medium text-stone-600 hover:text-[#1C1917] transition-colors cursor-pointer"
            >
              All orders &rarr;
            </button>
          )}
        </div>

        {totalOrdersCount === 0 ? (
          <div className="py-8 text-center text-xs text-stone-500">
            No orders logged yet.
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="py-8 text-center text-xs text-stone-500">
            No orders in the {selectedStage} stage.
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {filteredOrders.map((order) => {
              const stage = getOrderStage(order);
              const stageConfig = chartData.find((c) => c.stage === stage);
              const paymentNorm = normalizeOrderPayments(order);
              const price = paymentNorm.total;
              const itemLabel = resolveOrderItemLabel(order);
              const isMenuOpen = openMenuOrderId === order.id;

              return (
                <div
                  key={order.id}
                  className="py-3.5 px-2 -mx-2 rounded-xl hover:bg-[#FAF8F5] transition-colors space-y-2"
                >
                  <div
                    onClick={() => {
                      setEditOrderTarget(order);
                      if (onSelectOrder) onSelectOrder(order.id);
                    }}
                    className="flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <div className="min-w-0 flex-1 grid grid-cols-1 sm:grid-cols-12 items-center gap-2 sm:gap-4">
                      <div className="sm:col-span-4 font-medium text-sm text-[#1C1917] truncate">
                        {order.customerName || "Customer Order"}
                        {(order as any).isGift && (
                          <span
                            data-testid={`order-gift-badge-${order.id}`}
                            title={(order as any).giftNote ? `Gift note: ${(order as any).giftNote}` : "Gift"}
                            className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border bg-amber-50 text-amber-800 border-amber-200"
                          >
                            Gift
                          </span>
                        )}
                      </div>
                      <div className="sm:col-span-5 text-xs text-stone-500 truncate">
                        {itemLabel}
                      </div>
                      <div className="sm:col-span-3 flex items-center sm:justify-end gap-3">
                        <span className="text-xs font-mono font-semibold text-[#1C1917]">
                          ${price.toFixed(2)}
                        </span>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                            stageConfig?.badgeClass || "bg-stone-100 text-stone-700 border-stone-200"
                          }`}
                        >
                          {order.status || stage}
                        </span>
                      </div>
                    </div>

                    {/* "..." Row Actions Menu */}
                    <div
                      className="relative shrink-0 flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {onDeleteOrder && (
                        <button
                          type="button"
                          data-testid={`recent-order-delete-btn-${order.id}`}
                          onClick={() => onDeleteOrder(order)}
                          className="min-h-[44px] px-2.5 py-1.5 rounded-lg text-[11px] font-mono text-rose-700 hover:bg-rose-50 border border-rose-200/80 flex items-center gap-1 transition-colors cursor-pointer"
                          title="Delete order"
                        >
                          <Trash2 size={12} className="text-rose-600" />
                          <span className="hidden sm:inline">Delete order</span>
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid={`recent-order-menu-btn-${order.id}`}
                        onClick={() =>
                          setOpenMenuOrderId(isMenuOpen ? null : order.id)
                        }
                        className="w-11 h-11 rounded-lg flex items-center justify-center text-stone-400 hover:text-[#1C1917] hover:bg-stone-100 transition-colors cursor-pointer"
                        title="Order actions"
                      >
                        <MoreHorizontal size={16} />
                      </button>

                      {isMenuOpen && (
                        <div className="absolute right-0 top-11 w-48 bg-white rounded-xl border border-stone-200/90 shadow-lg py-1 z-30 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuOrderId(null);
                              setEditOrderTarget(order);
                            }}
                            className="w-full px-3.5 py-2.5 text-left text-stone-700 hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                          >
                            <Pencil size={13} className="text-stone-500" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuOrderId(null);
                              setRecordPaymentOrder(order);
                            }}
                            className="w-full px-3.5 py-2.5 text-left text-stone-700 hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                          >
                            <DollarSign size={13} className="text-[#7A5D33]" />
                            <span>Record payment</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuOrderId(null);
                              setPrintInvoiceOrder(order);
                            }}
                            className="w-full px-3.5 py-2.5 text-left text-stone-700 hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                          >
                            <Printer size={13} className="text-stone-500" />
                            <span>Print invoice</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`recent-order-resend-confirmation-btn-${order.id}`}
                            onClick={() => {
                              setOpenMenuOrderId(null);
                              setResendConfirmationOrder(order);
                            }}
                            className="w-full px-3.5 py-2.5 text-left text-stone-700 hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                          >
                            <Mail size={13} className="text-[#7A5D33]" />
                            <span>Resend confirmation</span>
                          </button>
                          {onDeleteOrder && (
                            <>
                              <div className="my-1 border-t border-stone-100" />
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuOrderId(null);
                                  onDeleteOrder(order);
                                }}
                                className="w-full px-3.5 py-2.5 text-left text-rose-700 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                              >
                                <Trash2 size={13} className="text-rose-600" />
                                <span>Delete order</span>
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {onSetStatus && (
                    <OrderQuickActions order={order} onSetStatus={onSetStatus} onPrintLabel={onPrintLabel} />
                  )}

                  {/* Inline Carrier & Tracking / Pickup Control */}
                  <div onClick={(e) => e.stopPropagation()}>
                    <OrderTrackingAndPickupControl
                      order={order}
                      compact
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
                  </div>
                </div>
              );
            })}
          </div>
        )}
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

      {/* Resend Order Confirmation Email Modal */}
      <ResendConfirmationEmailModal
        order={resendConfirmationOrder}
        onClose={() => setResendConfirmationOrder(null)}
        onResent={(updatedOrder) => {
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
    </div>
  );
}

// Mount helper for vanilla/bundled integration
declare global {
  interface Window {
    OrderStatusDashboard: typeof OrderStatusDashboard;
    renderOrderStatusDashboard: (containerOrId?: string | HTMLElement, props?: OrderStatusDashboardProps) => void;
    unmountOrderStatusDashboard: (containerOrId?: string | HTMLElement) => void;
  }
}

window.renderOrderStatusDashboard = function (containerOrId?: string | HTMLElement, props: OrderStatusDashboardProps = {}) {
  let el: HTMLElement | null = null;
  if (typeof containerOrId === "string") {
    el = document.getElementById(containerOrId);
  } else if (containerOrId instanceof HTMLElement) {
    el = containerOrId;
  }
  if (!el) {
    el = document.getElementById("hc-order-status-dashboard-root");
    if (!el) {
      el = document.createElement("div");
      el.id = "hc-order-status-dashboard-root";
      document.body.appendChild(el);
    }
  }
  const target = el as HTMLElement & { _reactRoot?: ReactDOM.Root };
  if (!target._reactRoot) {
    target._reactRoot = ReactDOM.createRoot(target);
  }
  target._reactRoot.render(React.createElement(OrderStatusDashboard, props));
};

window.unmountOrderStatusDashboard = function (containerOrId?: string | HTMLElement) {
  let el: HTMLElement | null = null;
  if (typeof containerOrId === "string") {
    el = document.getElementById(containerOrId);
  } else if (containerOrId instanceof HTMLElement) {
    el = containerOrId;
  } else {
    el = document.getElementById("hc-order-status-dashboard-root");
  }
  if (!el) return;
  const target = el as HTMLElement & { _reactRoot?: ReactDOM.Root };
  if (target && target._reactRoot) {
    target._reactRoot.unmount();
    delete target._reactRoot;
  }
};

window.OrderStatusDashboard = OrderStatusDashboard;
