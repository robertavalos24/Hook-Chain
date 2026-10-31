import React from 'react';
import {
  Clock,
  Lock,
  DollarSign,
  Pencil,
  Trash2,
  Link2,
  ArrowRight,
  CheckCircle2,
  FileText,
  Mail,
  Copy,
  AlertCircle,
} from 'lucide-react';
import {
  normalizeOrderActivityLog,
  OrderActivityLogEntry,
  OrderActivityAction,
  normalizeOrderMessages,
  OrderMessageEntry,
  OrderMessageType,
  OrderMessageStatus,
} from '../lib/orderPayments';

interface OrderActivityTimelineProps {
  order: any;
  compact?: boolean;
}

function getActionBadge(action: OrderActivityAction): {
  label: string;
  badgeClass: string;
  icon: React.ReactNode;
} {
  switch (action) {
    case 'status_change':
      return {
        label: 'Status Move',
        badgeClass: 'bg-sky-50 text-sky-900 border-sky-200',
        icon: <CheckCircle2 size={11} className="text-sky-700" />,
      };
    case 'payment_added':
      return {
        label: 'Payment Added',
        badgeClass: 'bg-emerald-50 text-emerald-900 border-emerald-200',
        icon: <DollarSign size={11} className="text-emerald-700" />,
      };
    case 'payment_edited':
      return {
        label: 'Payment Edited',
        badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
        icon: <Pencil size={11} className="text-amber-700" />,
      };
    case 'payment_deleted':
      return {
        label: 'Payment Deleted',
        badgeClass: 'bg-rose-50 text-rose-900 border-rose-200',
        icon: <Trash2 size={11} className="text-rose-700" />,
      };
    case 'balance_link_sent':
      return {
        label: 'Balance Link Sent',
        badgeClass: 'bg-teal-50 text-teal-900 border-teal-200',
        icon: <Link2 size={11} className="text-[#008080]" />,
      };
    case 'order_created':
      return {
        label: 'Order Created',
        badgeClass: 'bg-stone-100 text-stone-800 border-stone-200',
        icon: <FileText size={11} className="text-stone-600" />,
      };
    case 'details_edited':
    default:
      return {
        label: 'Details Edited',
        badgeClass: 'bg-purple-50 text-purple-900 border-purple-200',
        icon: <Pencil size={11} className="text-purple-700" />,
      };
  }
}

function formatActivityTimestamp(iso: string): string {
  if (!iso) return 'Just now';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const OrderActivityTimeline: React.FC<OrderActivityTimelineProps> = ({
  order,
  compact = false,
}) => {
  const entries = normalizeOrderActivityLog(order);
  // Display newest first in timeline
  const sortedEntries: OrderActivityLogEntry[] = [...entries].sort((a, b) => {
    const tA = new Date(a.timestamp || 0).getTime() || 0;
    const tB = new Date(b.timestamp || 0).getTime() || 0;
    return tB - tA;
  });

  return (
    <div
      data-testid="order-activity-log-timeline"
      className="bg-[#FAF8F5] rounded-xl border border-stone-200 p-3.5 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Clock size={13} className="text-[#008080]" />
          <span className="text-[11px] font-mono uppercase tracking-wider text-stone-700 font-bold">
            Order Activity Log ({sortedEntries.length})
          </span>
        </div>
        <span
          data-testid="activity-log-readonly-badge"
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-100 text-stone-500 border border-stone-200 text-[9.5px] font-mono"
          title="Server-authored audit trail. Admin-only and cannot be edited."
        >
          <Lock size={9} />
          <span>Admin-only &middot; Read-only</span>
        </span>
      </div>

      {sortedEntries.length === 0 ? (
        <div className="py-3 text-center text-[11px] text-stone-500 font-mono bg-white rounded-lg border border-stone-200/70">
          No activity entries recorded yet. Status moves, payment updates, balance links, and detail edits appear here automatically.
        </div>
      ) : (
        <div
          className={`relative pl-4 border-l-2 border-stone-200 space-y-2.5 ${
            compact ? 'max-h-44' : 'max-h-64'
          } overflow-y-auto pr-1`}
        >
          {sortedEntries.map((entry, idx) => {
            const badge = getActionBadge(entry.action);
            const hasFieldChanges =
              Array.isArray(entry.changes) && entry.changes.length > 0;

            return (
              <div
                key={entry.id || idx}
                data-testid={`activity-log-entry-${entry.action}`}
                className="relative bg-white rounded-lg border border-stone-200/90 p-2.5 shadow-2xs text-[11px]"
              >
                {/* Timeline dot */}
                <span className="absolute -left-[21px] top-3.5 w-2.5 h-2.5 rounded-full bg-[#008080] ring-2 ring-[#FAF8F5]" />

                {/* Header: Action Badge, Who, When */}
                <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9.5px] font-mono font-bold ${badge.badgeClass}`}
                    >
                      {badge.icon}
                      <span>{badge.label}</span>
                    </span>
                    <span
                      data-testid="activity-log-actor"
                      className="font-mono font-semibold text-stone-800 text-[10.5px]"
                    >
                      by {entry.actor || 'Studio Admin'}
                    </span>
                  </div>
                  <span
                    data-testid="activity-log-timestamp"
                    className="font-mono text-[10px] text-stone-400"
                  >
                    {formatActivityTimestamp(entry.timestamp)}
                  </span>
                </div>

                {/* Summary */}
                <div className="text-stone-800 font-medium leading-snug">
                  {entry.summary}
                </div>

                {/* What Changed: Old Value -> New Value */}
                {hasFieldChanges ? (
                  <div className="mt-1.5 space-y-1">
                    {entry.changes!.map((ch, cIdx) => (
                      <div
                        key={cIdx}
                        data-testid="activity-log-change-row"
                        className="flex flex-wrap items-center gap-1.5 px-2 py-1 rounded bg-stone-50 border border-stone-200/70 font-mono text-[10px]"
                      >
                        <span className="font-bold text-stone-600">
                          {ch.field}:
                        </span>
                        <span
                          data-testid="activity-log-old-value"
                          className="text-rose-700 line-through"
                        >
                          {ch.oldValue || 'None'}
                        </span>
                        <ArrowRight size={10} className="text-stone-400 shrink-0" />
                        <span
                          data-testid="activity-log-new-value"
                          className="text-emerald-800 font-bold"
                        >
                          {ch.newValue || 'None'}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  (entry.oldValue !== undefined ||
                    entry.newValue !== undefined) && (
                    <div
                      data-testid="activity-log-change-row"
                      className="mt-1.5 flex flex-wrap items-center gap-1.5 px-2 py-1 rounded bg-stone-50 border border-stone-200/70 font-mono text-[10px]"
                    >
                      <span
                        data-testid="activity-log-old-value"
                        className="text-rose-700 line-through"
                      >
                        {entry.oldValue || 'None'}
                      </span>
                      <ArrowRight size={10} className="text-stone-400 shrink-0" />
                      <span
                        data-testid="activity-log-new-value"
                        className="text-emerald-800 font-bold"
                      >
                        {entry.newValue || 'None'}
                      </span>
                    </div>
                  )
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

function getMessageTypeLabel(type: OrderMessageType): string {
  switch (type) {
    case 'receipt':
      return 'Receipt';
    case 'review_request':
      return 'Review Request';
    case 'shipping':
      return 'On Its Way';
    case 'balance_link':
      return 'Balance Link';
    case 'quote':
      return 'Quote';
    default:
      return 'Email';
  }
}

function getMessageStatusBadge(status: OrderMessageStatus): {
  label: string;
  badgeClass: string;
  icon: React.ReactNode;
} {
  switch (status) {
    case 'failed':
      return {
        label: 'failed',
        badgeClass: 'bg-rose-50 text-rose-900 border-rose-200',
        icon: <AlertCircle size={10} className="text-rose-700" />,
      };
    case 'copied by admin':
      return {
        label: 'copied by admin',
        badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
        icon: <Copy size={10} className="text-amber-700" />,
      };
    case 'sent':
    default:
      return {
        label: 'sent',
        badgeClass: 'bg-emerald-50 text-emerald-900 border-emerald-200',
        icon: <CheckCircle2 size={10} className="text-emerald-700" />,
      };
  }
}

export const OrderMessagesTimeline: React.FC<OrderActivityTimelineProps> = ({
  order,
  compact = false,
}) => {
  const entries = normalizeOrderMessages(order);
  const sortedEntries: OrderMessageEntry[] = [...entries].sort((a, b) => {
    const tA = new Date(a.date || 0).getTime() || 0;
    const tB = new Date(b.date || 0).getTime() || 0;
    return tB - tA;
  });

  return (
    <div
      data-testid="order-messages-log-section"
      className="bg-[#FAF8F5] rounded-xl border border-stone-200 p-3.5 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Mail size={13} className="text-[#008080]" />
          <span className="text-[11px] font-mono uppercase tracking-wider text-stone-700 font-bold">
            Messages ({sortedEntries.length})
          </span>
        </div>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-100 text-stone-500 border border-stone-200 text-[9.5px] font-mono">
          <Lock size={9} />
          <span>Customer Message Log</span>
        </span>
      </div>

      {sortedEntries.length === 0 ? (
        <div className="py-3 text-center text-[11px] text-stone-500 font-mono bg-white rounded-lg border border-stone-200/70">
          No customer messages logged yet. Receipts, review requests, shipping updates, balance links, and quotes appear here automatically.
        </div>
      ) : (
        <div
          className={`relative pl-4 border-l-2 border-stone-200 space-y-2.5 ${
            compact ? 'max-h-44' : 'max-h-64'
          } overflow-y-auto pr-1`}
        >
          {sortedEntries.map((msg, idx) => {
            const statusBadge = getMessageStatusBadge(msg.status);
            return (
              <div
                key={msg.id || idx}
                data-testid={`message-log-entry-${msg.type}`}
                className="relative bg-white rounded-lg border border-stone-200/90 p-2.5 shadow-2xs text-[11px]"
              >
                <span className="absolute -left-[21px] top-3.5 w-2.5 h-2.5 rounded-full bg-[#008080] ring-2 ring-[#FAF8F5]" />

                <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border bg-teal-50 text-teal-900 border-teal-200 text-[9.5px] font-mono font-bold">
                      <span>{getMessageTypeLabel(msg.type)}</span>
                    </span>
                    <span
                      data-testid="message-log-status"
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9.5px] font-mono font-bold ${statusBadge.badgeClass}`}
                    >
                      {statusBadge.icon}
                      <span>{statusBadge.label}</span>
                    </span>
                  </div>
                  <span
                    data-testid="message-log-date"
                    className="font-mono text-[10px] text-stone-400"
                  >
                    {formatActivityTimestamp(msg.date)}
                  </span>
                </div>

                <div
                  data-testid="message-log-subject"
                  className="text-stone-900 font-semibold leading-snug"
                >
                  {msg.subject}
                </div>

                <div
                  data-testid="message-log-recipient"
                  className="mt-1 font-mono text-[10px] text-stone-500"
                >
                  Recipient: <span className="text-stone-800">{msg.recipient || 'Patron'}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

