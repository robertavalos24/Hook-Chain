import React, { useState } from "react";
import { Check, Star } from "lucide-react";
import { getAdminAuthHeaders } from "./OrderPaymentActions";
import { REVIEW_REMINDER_WAIT_DAYS, type ReviewReminder } from "../lib/reviewReminders";

interface ReviewReminderListProps {
  reminders: ReviewReminder[];
  onOpenOrder: (order: any) => void;
  /** Called once a reminder has been sent or skipped, so the panel can hide it. */
  onHandled: (id: string) => void;
}

const SHOWN_AT_FIRST = 5;

function shortDate(date: Date) {
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/**
 * Customers to ask for a review. Nothing is emailed until the studio presses
 * Send and confirms. Skip hides the customer without emailing them.
 */
export default function ReviewReminderList({ reminders, onOpenOrder, onHandled }: ReviewReminderListProps) {
  const [showAll, setShowAll] = useState(false);
  const [busy, setBusy] = useState<{ id: string; action: "send" | "skip" } | null>(null);
  const [sentIds, setSentIds] = useState<Set<string>>(() => new Set());
  const [errors, setErrors] = useState<Record<string, string>>({});

  const setError = (id: string, message: string) => setErrors((prev) => ({ ...prev, [id]: message }));

  const send = async (item: ReviewReminder) => {
    const firstName = item.customerName.split(/\s+/)[0] || item.customerName;
    if (!window.confirm(`Email ${firstName} (${item.email}) a review request for their ${item.bagName}?`)) return;
    setBusy({ id: item.id, action: "send" });
    setError(item.id, "");
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(item.id)}/review-request`, {
        method: "POST",
        headers: getAdminAuthHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || "The review request didn’t send.");
      setSentIds((prev) => new Set(prev).add(item.id));
      window.setTimeout(() => onHandled(item.id), 1500);
    } catch (err: any) {
      setError(item.id, err?.message || "The review request didn’t send.");
    } finally {
      setBusy(null);
    }
  };

  const skip = async (item: ReviewReminder) => {
    setBusy({ id: item.id, action: "skip" });
    setError(item.id, "");
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(item.id)}/review-reminder-skip`, {
        method: "POST",
        headers: getAdminAuthHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || "Couldn't hide that reminder. Try again.");
      onHandled(item.id);
    } catch (err: any) {
      setError(item.id, err?.message || "Couldn't hide that reminder. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const shown = showAll ? reminders : reminders.slice(0, SHOWN_AT_FIRST);

  return (
    <div data-testid="review-reminders">
      <div className="px-5 pt-4 pb-2 text-xs font-mono uppercase tracking-wider text-stone-500 flex items-center gap-2">
        <Star size={14} /> Ask for a review ({reminders.length})
      </div>
      <ul>
        {shown.map((item) => {
          const sent = sentIds.has(item.id);
          const rowBusy = busy?.id === item.id ? busy.action : null;
          return (
            <li key={item.id} className="px-5 py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between" data-testid={`review-reminder-${item.id}`}>
              <button type="button" onClick={() => onOpenOrder(item.order)} className="min-w-0 text-left hover:underline min-h-[44px] sm:min-h-0">
                <span className="block text-sm font-medium text-stone-900 truncate">{item.customerName}</span>
                <span className="block text-xs text-stone-500 font-mono">
                  {item.bagName} · {item.finishedHow} {shortDate(item.finishedAt)} · {item.daysSince} days ago
                </span>
                {errors[item.id] ? <span className="block text-xs text-rose-700 mt-1" role="alert">{errors[item.id]}</span> : null}
              </button>
              <span className="flex items-center gap-2 shrink-0">
                {sent ? (
                  <span className="text-xs font-mono text-emerald-700 flex items-center gap-1 min-h-[44px]">
                    <Check size={14} /> Sent
                  </span>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => skip(item)}
                      disabled={Boolean(busy)}
                      className="min-h-[44px] px-3 text-xs font-mono uppercase text-stone-500 hover:text-stone-800 disabled:opacity-50"
                      data-testid={`review-reminder-skip-${item.id}`}
                    >
                      {rowBusy === "skip" ? "Hiding…" : "Skip"}
                    </button>
                    <button
                      type="button"
                      onClick={() => send(item)}
                      disabled={Boolean(busy)}
                      className="min-h-[44px] px-4 rounded-lg bg-[#1C1917] text-white text-xs font-mono uppercase tracking-wide hover:bg-[#7A5D33] disabled:opacity-50"
                      data-testid={`review-reminder-send-${item.id}`}
                    >
                      {rowBusy === "send" ? "Sending…" : "Send review request"}
                    </button>
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      {reminders.length > SHOWN_AT_FIRST && (
        <button type="button" onClick={() => setShowAll((v) => !v)} className="px-5 pb-3 min-h-[44px] text-xs font-mono uppercase text-[#7A5D33] hover:underline">
          {showAll ? "Show fewer" : `Show all ${reminders.length}`}
        </button>
      )}
      <p className="px-5 pb-3 text-[11px] text-stone-500">
        Bags delivered, picked up or shipped {REVIEW_REMINDER_WAIT_DAYS}+ days ago. Nothing is emailed until you press Send. Skip hides a customer without emailing them.
      </p>
    </div>
  );
}
