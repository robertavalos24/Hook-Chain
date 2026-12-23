import React, { useEffect, useMemo, useState } from "react";
import { AlertCircle, CalendarClock, CheckCircle2, DollarSign, Package, Star } from "lucide-react";
import { buildDueOrders, buildOwedOrders, describeDue, type DueOrder } from "../lib/studioTodo";
import { buildReviewReminders, REVIEW_REMINDER_WAIT_DAYS } from "../lib/reviewReminders";
import ReviewReminderList from "./ReviewReminderList";
import { orderStatusLabel } from "../lib/orderRows";
import { dollars } from "../lib/money";

type StudioTab = "orders" | "kanban" | "materials" | "reviews" | "money";

interface StudioTodayPanelProps {
  /** Orders with donations already removed. */
  orders: any[];
  lowStockCount: number;
  onOpenOrder: (order: any) => void;
  onNavigate: (tab: StudioTab) => void;
}

const DUE_STYLES: Record<DueOrder["dueState"], string> = {
  overdue: "bg-rose-100 text-rose-800 border-rose-200",
  "due-today": "bg-amber-100 text-amber-900 border-amber-200",
  "due-soon": "bg-amber-50 text-amber-800 border-amber-200",
  "on-track": "bg-stone-100 text-stone-700 border-stone-200"
};

const ROW_CLASS =
  "w-full text-left px-5 py-3 min-h-[44px] flex items-center justify-between gap-3 hover:bg-stone-50 transition-colors cursor-pointer";

function formatShortDate(date: Date) {
  return date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

/**
 * "Needs attention today" checklist for the Studio Overview. Read-only: it
 * only links to the existing screens where the work is done.
 */
export default function StudioTodayPanel({ orders, lowStockCount, onOpenOrder, onNavigate }: StudioTodayPanelProps) {
  const [pendingReviews, setPendingReviews] = useState<number | null>(null);
  // Orders that already have a review. Null until loaded, so nobody is listed by mistake.
  const [reviewedIds, setReviewedIds] = useState<Set<string> | null>(null);
  // Orders asked or skipped from this panel, hidden at once without waiting for a reload.
  const [handledIds, setHandledIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/reviewed-order-ids")
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (cancelled || !body || !Array.isArray(body.ids)) return;
        setReviewedIds(new Set(body.ids.map(String)));
      })
      .catch(() => {
        // Without the list the reminder stays hidden rather than risk asking someone twice.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/reviews")
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (cancelled || !body) return;
        const list = Array.isArray(body.data) ? body.data : Array.isArray(body.reviews) ? body.reviews : [];
        setPendingReviews(list.filter((r: any) => r && r.approved === false).length);
      })
      .catch(() => {
        // The checklist still works without the review count.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const dueOrders = useMemo(() => buildDueOrders(orders), [orders]);
  const urgent = dueOrders.filter((o) => o.dueState !== "on-track");
  const owed = useMemo(() => buildOwedOrders(orders), [orders]);
  const owedTotal = owed.reduce((sum, o) => sum + o.balanceDue, 0);

  const reviewReminders = useMemo(
    () => (reviewedIds ? buildReviewReminders(orders, reviewedIds).filter((r) => !handledIds.has(r.id)) : []),
    [orders, reviewedIds, handledIds]
  );
  const markHandled = (id: string) => setHandledIds((prev) => new Set(prev).add(id));

  const nothingToDo =
    urgent.length === 0 && owed.length === 0 && lowStockCount === 0 && !pendingReviews && reviewReminders.length === 0;

  return (
    <section aria-labelledby="studio-today-heading" className="bg-white rounded-2xl border border-stone-200/70 overflow-hidden">
      <div className="px-5 sm:px-6 py-4 border-b border-stone-100 flex items-center justify-between gap-3">
        <h2 id="studio-today-heading" className="font-serif font-bold text-base text-[#1C1917] flex items-center gap-2">
          <CalendarClock size={18} className="text-[#7A5D33]" />
          Needs attention today
        </h2>
        <span className="text-xs text-stone-500">
          {formatShortDate(new Date())}
        </span>
      </div>

      {nothingToDo ? (
        <div className="px-6 py-8 text-center text-sm text-stone-600 flex flex-col items-center gap-2">
          <CheckCircle2 size={22} className="text-emerald-600" />
          All caught up: nothing is late, owed or waiting on a review.
        </div>
      ) : (
        <div className="divide-y divide-stone-100">
          {/* 1. Orders due soon or late */}
          {urgent.length > 0 && (
            <div>
              <div className="px-5 pt-4 pb-2 text-xs text-stone-500 flex items-center gap-2">
                <Package size={14} /> Orders to finish ({urgent.length})
              </div>
              <ul>
                {urgent.slice(0, 6).map((item) => (
                  <li key={item.id || item.customerName}>
                    <button type="button" className={ROW_CLASS} onClick={() => onOpenOrder(item.order)}>
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-stone-900 truncate">{item.customerName}</span>
                        <span className="block text-xs text-stone-500">
                          {orderStatusLabel(item.status)}, {item.isReadyMade ? "ship by" : "finish by"} {formatShortDate(item.dueDate)}
                          {item.dueDateIsSet ? "" : item.neededBy && item.neededBy.getTime() === item.dueDate.getTime() ? " (customer's date)" : " (est.)"}
                        </span>
                      </span>
                      <span className={`shrink-0 text-[11px] px-2 py-0.5 rounded-full font-bold border ${DUE_STYLES[item.dueState]}`}>
                        {describeDue(item)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {urgent.length > 6 && (
                <button type="button" onClick={() => onNavigate("kanban")} className="px-5 pb-3 min-h-[44px] text-xs text-[#7A5D33] hover:underline">
                  See all {urgent.length} on the Production board
                </button>
              )}
            </div>
          )}

          {/* 2. Balances to collect */}
          {owed.length > 0 && (
            <div>
              <div className="px-5 pt-4 pb-2 text-xs text-stone-500 flex items-center gap-2">
                <DollarSign size={14} /> Balances to collect ({dollars(owedTotal)})
              </div>
              <ul>
                {owed.slice(0, 4).map((item) => (
                  <li key={item.id || item.customerName}>
                    <button type="button" className={ROW_CLASS} onClick={() => onOpenOrder(item.order)}>
                      <span className="text-sm font-medium text-stone-900 truncate">{item.customerName}</span>
                      <span className="shrink-0 text-sm font-bold text-stone-800">{dollars(item.balanceDue)}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {owed.length > 4 && (
                <button type="button" onClick={() => onNavigate("money")} className="px-5 pb-3 min-h-[44px] text-xs text-[#7A5D33] hover:underline">
                  See all {owed.length} in Money
                </button>
              )}
            </div>
          )}

          {/* 3. Materials short for open orders */}
          {lowStockCount > 0 && (
            <button type="button" className={ROW_CLASS} onClick={() => onNavigate("materials")}>
              <span className="text-sm text-stone-900 flex items-center gap-2">
                <AlertCircle size={15} className="text-amber-600" />
                {lowStockCount} material{lowStockCount === 1 ? " is" : "s are"} short for open orders
              </span>
              <span className="text-xs text-[#7A5D33]">Open Yarn colours &amp; supplies</span>
            </button>
          )}

          {/* 4. Customers to ask for a review (sent only when the studio presses Send) */}
          {reviewReminders.length > 0 && (
            <ReviewReminderList reminders={reviewReminders} onOpenOrder={onOpenOrder} onHandled={markHandled} />
          )}

          {/* 5. Reviews waiting for approval */}
          {pendingReviews ? (
            <button type="button" className={ROW_CLASS} onClick={() => onNavigate("reviews")}>
              <span className="text-sm text-stone-900 flex items-center gap-2">
                <Star size={15} className="text-amber-500" />
                {pendingReviews} review{pendingReviews === 1 ? "" : "s"} waiting for approval
              </span>
              <span className="text-xs text-[#7A5D33]">Open Reviews</span>
            </button>
          ) : null}
        </div>
      )}

      <details className="border-t border-stone-100 text-[11px] text-stone-500">
        <summary className="px-5 min-h-[40px] flex items-center cursor-pointer select-none hover:text-stone-700">How these dates are worked out</summary>
        <p className="px-5 pb-3">
          Days are business days. An order's own due date is used when it has one. Dates marked "est." count 7 business days from the order for a custom bag, and 5 to ship a ready-made
          one. Review reminders show {REVIEW_REMINDER_WAIT_DAYS} days after a bag is delivered, picked up or shipped, and nothing is emailed until you press Send.
        </p>
      </details>
    </section>
  );
}
