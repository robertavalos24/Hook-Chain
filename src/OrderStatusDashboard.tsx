import * as React from 'react';
import { useState, useMemo, useEffect } from "react";
import * as ReactDOM from "react-dom/client";
import { applyOrderPaymentFields, normalizeOrderPayments, OrderPaymentEntry, OrderPaymentStatus, roundCurrency } from "./lib/orderPayments";
import {
  OrderPaymentSummary,
  RecordPaymentModal,
  SendBalanceLinkModal,
  EditOrderModal,
} from "./components/OrderPaymentActions";
import { PrintableOrderInvoiceModal } from "./components/PrintableOrderInvoiceModal";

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
}

export function OrderStatusDashboard({
  orders = [],
  onNavigate,
  onSelectOrder,
  onOrderPaymentUpdated,
}: OrderStatusDashboardProps) {
  const [selectedStage, setSelectedStage] = useState<string | null>(null);
  const [recordPaymentOrder, setRecordPaymentOrder] = useState<any | null>(null);
  const [balanceLinkOrder, setBalanceLinkOrder] = useState<any | null>(null);
  const [printInvoiceOrder, setPrintInvoiceOrder] = useState<any | null>(null);
  const [editOrderTarget, setEditOrderTarget] = useState<any | null>(null);
  const [localOrderOverrides, setLocalOrderOverrides] = useState<Record<string, any>>({});

  useEffect(() => {
    setLocalOrderOverrides({});
  }, [orders]);

  // Effective orders strictly from live atelier registry merged with any immediate payment updates
  const currentOrders = useMemo(() => {
    return (orders || []).map((o) =>
      applyOrderPaymentFields(
        localOrderOverrides[o.id] ? { ...o, ...localOrderOverrides[o.id] } : o
      )
    );
  }, [orders, localOrderOverrides]);

  // Categorize order into one of the key studio stages
  const getOrderStage = (order: OrderItem): "Crocheting" | "Shipped" | "Pickup" | "Placed" | "Delayed" => {
    const status = (order.status || "").toLowerCase().trim();
    const delivery = (order.deliveryMethod || "").toLowerCase().trim();

    if (status === "crocheting" || status === "in progress" || status.includes("crochet")) {
      return "Crocheting";
    }
    if (status === "delayed" || status === "on hold") {
      return "Delayed";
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
    // Default fallback based on delivery method
    if (delivery === "pickup") return "Pickup";
    if (delivery === "shipping") return "Shipped";
    return "Placed";
  };

  // Compute stage aggregates
  const stageStats = useMemo(() => {
    const stats: Record<string, { count: number; totalValue: number; orders: OrderItem[] }> = {
      Crocheting: { count: 0, totalValue: 0, orders: [] },
      Shipped: { count: 0, totalValue: 0, orders: [] },
      Pickup: { count: 0, totalValue: 0, orders: [] },
      Placed: { count: 0, totalValue: 0, orders: [] },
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
      stage: "Crocheting",
      displayName: "Crocheting",
      count: stageStats.Crocheting.count,
      totalValue: stageStats.Crocheting.totalValue,
      color: "#D97706", // Amber 600
      accentColor: "#F59E0B",
      icon: "🧶",
      badgeClass: "bg-amber-100 text-amber-900 border-amber-200",
      desc: "Handcrafted on hook in workshop",
      actionLabel: "Active Crafting",
    },
    {
      stage: "Shipped",
      displayName: "Shipped",
      count: stageStats.Shipped.count,
      totalValue: stageStats.Shipped.totalValue,
      color: "#0284C7", // Sky 600
      accentColor: "#38BDF8",
      icon: "🚚",
      badgeClass: "bg-sky-100 text-sky-900 border-sky-200",
      desc: "Dispatched via postal or courier",
      actionLabel: "En Route / Delivered",
    },
    {
      stage: "Pickup",
      displayName: "Pickup",
      count: stageStats.Pickup.count,
      totalValue: stageStats.Pickup.totalValue,
      color: "#059669", // Emerald 600
      accentColor: "#34D399",
      icon: "🛍️",
      badgeClass: "bg-emerald-100 text-emerald-900 border-emerald-200",
      desc: "Studio pickup ready or collected",
      actionLabel: "Local Studio Hand-off",
    },
    {
      stage: "Placed",
      displayName: "Placed",
      count: stageStats.Placed.count,
      totalValue: stageStats.Placed.totalValue,
      color: "#7C3AED", // Violet 600
      accentColor: "#A78BFA",
      icon: "✨",
      badgeClass: "bg-purple-100 text-purple-900 border-purple-200",
      desc: "Queued & yarn sourcing underway",
      actionLabel: "Under Review",
    },
    {
      stage: "Delayed",
      displayName: "Delayed",
      count: stageStats.Delayed.count,
      totalValue: stageStats.Delayed.totalValue,
      color: "#E11D48", // Rose 600
      accentColor: "#FB7185",
      icon: "⚠️",
      badgeClass: "bg-rose-100 text-rose-900 border-rose-200",
      desc: "Awaiting material replenishment",
      actionLabel: "Action Required",
    },
  ], [stageStats]);

  const totalOrdersCount = currentOrders.length;
  const inProgressCount = stageStats.Crocheting.count + stageStats.Placed.count;
  const fulfilledCount = stageStats.Shipped.count + stageStats.Pickup.count;

  const dashboardPaymentTotals = useMemo(() => {
    let totalDepositPaid = 0;
    let totalBalanceDue = 0;
    currentOrders.forEach((order) => {
      const isDon =
        String(order?.status || "").toLowerCase().includes("donat") ||
        String(order?.orderType || order?.tenderType || "").toUpperCase() === "DONATION";
      if (isDon) return;
      const norm = normalizeOrderPayments(order);
      totalDepositPaid = roundCurrency(totalDepositPaid + norm.amountPaid);
      totalBalanceDue = roundCurrency(totalBalanceDue + norm.balanceDue);
    });
    return { totalDepositPaid, totalBalanceDue };
  }, [currentOrders]);

  // Filtered orders list based on selected stage
  const filteredOrders = useMemo(() => {
    if (!selectedStage) return currentOrders.slice(0, 6);
    return stageStats[selectedStage]?.orders || [];
  }, [currentOrders, selectedStage, stageStats]);

  return (
    <div id="order-status-dashboard" className="bg-white rounded-2xl border border-stone-200 shadow-2xs p-5 sm:p-6 mb-8 transition-all">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-stone-100">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="p-1.5 bg-stone-100 text-stone-700 rounded-lg text-sm font-semibold flex items-center justify-center">
              📊
            </span>
            <h3 className="text-base sm:text-lg font-serif font-bold text-stone-900 tracking-tight">
              Order Status & Fulfillment Pipeline
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200/80">
              {totalOrdersCount} Total {totalOrdersCount === 1 ? "Order" : "Orders"}
            </span>
          </div>
          <p className="text-xs text-stone-500 mt-1">
            Visual breakdown of orders across production stages: Crocheting on hook, Shipped dispatch, and Local Studio Pickup.
          </p>
        </div>

        {/* Navigation Action */}
        <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
          {onNavigate && (
            <button
              onClick={() => onNavigate("orders")}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
            >
              <span>View Orders</span>
              <span>→</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Summary Pill Highlights */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 my-4">
        <div className="px-3.5 py-2.5 rounded-xl bg-stone-50/80 border border-stone-200/60 flex items-center justify-between">
          <span className="text-xs text-stone-500 font-medium">In Workshop</span>
          <span className="text-sm font-bold font-serif text-amber-800">{inProgressCount} active</span>
        </div>
        <div className="px-3.5 py-2.5 rounded-xl bg-stone-50/80 border border-stone-200/60 flex items-center justify-between">
          <span className="text-xs text-stone-500 font-medium">Fulfilled</span>
          <span className="text-sm font-bold font-serif text-emerald-800">{fulfilledCount} ready/sent</span>
        </div>
        <div className="px-3.5 py-2.5 rounded-xl bg-stone-50/80 border border-stone-200/60 flex items-center justify-between">
          <span className="text-xs text-stone-500 font-medium">Crocheting</span>
          <span className="text-sm font-bold font-serif text-stone-900">{stageStats.Crocheting.count} on hook</span>
        </div>
        <div className="px-3.5 py-2.5 rounded-xl bg-stone-50/80 border border-stone-200/60 flex items-center justify-between">
          <span className="text-xs text-stone-500 font-medium">Shipped / Pickup</span>
          <span className="text-sm font-bold font-serif text-stone-900">{stageStats.Shipped.count} / {stageStats.Pickup.count}</span>
        </div>
        <div
          data-testid="dashboard-total-deposit-paid"
          className="px-3.5 py-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 flex items-center justify-between"
        >
          <span className="text-xs text-emerald-900 font-medium">Total Deposit Paid</span>
          <span className="text-sm font-bold font-mono text-emerald-900">
            ${dashboardPaymentTotals.totalDepositPaid.toFixed(2)}
          </span>
        </div>
        <div
          data-testid="dashboard-total-balance-due"
          className="px-3.5 py-2.5 rounded-xl bg-amber-50/70 border border-amber-200/80 flex items-center justify-between"
        >
          <span className="text-xs text-amber-900 font-medium">Balance Due</span>
          <span className="text-sm font-bold font-mono text-amber-900">
            ${dashboardPaymentTotals.totalBalanceDue.toFixed(2)}
          </span>
        </div>
      </div>

      {/* Stage Cards: Clickable for filter */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-5">
        {chartData.map((item) => {
          const isSelected = selectedStage === item.stage;
          const percentage = totalOrdersCount > 0 ? Math.round((item.count / totalOrdersCount) * 100) : 0;

          return (
            <button
              key={item.stage}
              onClick={() => setSelectedStage(isSelected ? null : item.stage)}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer relative overflow-hidden group ${
                isSelected
                  ? "border-stone-900 bg-stone-900 text-white shadow-sm ring-2 ring-stone-900/10"
                  : "border-stone-200/80 bg-stone-50/60 hover:bg-stone-50 hover:border-stone-300"
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-base">{item.icon}</span>
                <span
                  className="w-2.5 h-2.5 rounded-full ring-2 ring-white/50"
                  style={{ backgroundColor: item.color }}
                />
              </div>

              <div className="flex items-baseline gap-1.5">
                <span className={`text-2xl font-bold font-serif leading-none ${isSelected ? "text-white" : "text-stone-900"}`}>
                  {item.count}
                </span>
                <span className={`text-[11px] font-mono ${isSelected ? "text-stone-300" : "text-stone-400"}`}>
                  ({percentage}%)
                </span>
              </div>

              <div className={`text-xs font-bold mt-1 tracking-tight ${isSelected ? "text-amber-200" : "text-stone-800"}`}>
                {item.displayName}
              </div>

              <div className={`text-[10px] mt-0.5 line-clamp-1 ${isSelected ? "text-stone-300" : "text-stone-400"}`}>
                {item.desc}
              </div>
            </button>
          );
        })}
      </div>

      {/* Empty State Banner if no orders */}
      {totalOrdersCount === 0 && (
        <div className="py-10 px-4 text-center bg-stone-50/70 border border-stone-200/60 rounded-xl my-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#FAF8F5] text-stone-700 flex items-center justify-center text-xl mb-3 border border-stone-200">
            🧶
          </div>
          <h4 className="text-sm font-serif font-bold text-[#1C1917]">No active commissions logged in the atelier registry.</h4>
          <p className="text-xs text-stone-500 max-w-md mx-auto mt-1 mb-4 font-sans leading-relaxed">
            Client orders, bespoke made-to-order commissions, and studio hand-offs will automatically populate in this fulfillment pipeline upon confirmation.
          </p>
          <div className="flex items-center justify-center gap-3 flex-wrap">
            <a
              href="/commission"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1C1917] hover:bg-stone-800 text-[#FAF8F5] text-xs font-medium tracking-wide transition-colors cursor-pointer shadow-2xs"
            >
              Commission a Bespoke Piece
            </a>
            {onNavigate && (
              <button
                onClick={() => onNavigate("orders")}
                className="px-4 py-2 rounded-xl bg-white hover:bg-stone-50 text-stone-700 border border-stone-200 text-xs font-medium transition-colors cursor-pointer"
              >
                Manage Studio Log
              </button>
            )}
          </div>
        </div>
      )}

      {/* Selected Stage / Breakdown Orders List */}
      {totalOrdersCount > 0 && (
        <div className="pt-2">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-stone-700">
                {selectedStage ? `Orders in "${selectedStage}" Stage` : "Recent Pipeline Orders"}
              </h4>
              <span className="px-2 py-0.2 rounded-full text-[10px] font-bold bg-stone-100 text-stone-600">
                {filteredOrders.length}
              </span>
            </div>
            {selectedStage && (
              <button
                onClick={() => setSelectedStage(null)}
                className="text-xs text-stone-500 hover:text-stone-900 underline cursor-pointer"
              >
                Show All Stages
              </button>
            )}
          </div>

          {filteredOrders.length === 0 ? (
            <div className="p-4 text-center rounded-xl bg-stone-50 border border-stone-200/50 text-xs text-stone-500">
              No orders currently in the {selectedStage} stage.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {filteredOrders.slice(0, 6).map((order) => {
                const stage = getOrderStage(order);
                const stageConfig = chartData.find(c => c.stage === stage);
                const paymentNorm = normalizeOrderPayments(order);
                const price = paymentNorm.total;

                return (
                  <div
                    key={order.id}
                    onClick={() => {
                      if (onSelectOrder) onSelectOrder(order.id);
                      else if (onNavigate) onNavigate("orders");
                    }}
                    className="p-3.5 rounded-xl bg-white border border-stone-200/80 hover:border-stone-300 hover:shadow-xs transition-all flex flex-col justify-between gap-2 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-stone-900 text-xs truncate max-w-[160px]" title={order.customerName || "Customer Order"}>
                            {order.customerName || "Customer Order"}
                          </span>
                          {order.deliveryMethod === "pickup" ? (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              🛍️ Studio Pickup
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-sky-50 text-sky-800 border border-sky-200">
                              🚚 Shipping
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-stone-500 mt-0.5 truncate">
                          {order.yarnColorName && <span>🧶 {order.yarnColorName}</span>}
                          {order.hardwareColor && order.hardwareColor !== 'None' && <span>• ⚙️ {order.hardwareColor}</span>}
                          {order.date && <span>• {order.date}</span>}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-xs font-bold font-mono text-stone-900">
                          ${price.toFixed(2)}
                        </div>
                        <span className={`inline-block mt-0.5 px-2 py-0.2 rounded-full text-[10px] font-semibold border ${stageConfig?.badgeClass || "bg-stone-100 text-stone-700"}`}>
                          {order.status || stage}
                        </span>
                      </div>
                    </div>

                    <OrderPaymentSummary
                      order={order}
                      compact
                      onOpenRecordPayment={(ord) => setRecordPaymentOrder(ord)}
                      onOpenBalanceLink={(ord) => setBalanceLinkOrder(ord)}
                      onOpenPrintInvoice={(ord) => setPrintInvoiceOrder(ord)}
                      onOpenEditOrder={(ord) => setEditOrderTarget(ord)}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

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
