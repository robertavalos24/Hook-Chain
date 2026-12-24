import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Check, Search } from 'lucide-react';
import { getAdminAuthHeaders } from './OrderPaymentActions';
import { readReply, whyNotSent } from '../lib/studioSave';
import { MATERIAL_LABEL, matchesMaterial, orderMaterial, type MaterialFilter } from '../lib/saleMaterial';
import {
  buildReviewRequests,
  type ReviewRequestBag,
  type ReviewRequestBuyer,
  type ReviewRequestStatus,
} from '../lib/reviewRequests';

interface ReviewRequestListProps {
  orders: any[];
  /** Crochet, leather or both, from the switch at the top of the page. */
  material?: MaterialFilter;
  onOpenOrder: (order: any) => void;
  /** Called with the saved order after a request is sent. */
  onOrderUpdated: (order: any) => void;
  showToast?: (message: string) => void;
}

const SHOWN_AT_FIRST = 8;

const FILTERS: { value: ReviewRequestStatus; label: string }[] = [
  { value: 'not-sent', label: 'Not sent yet' },
  { value: 'sent', label: 'Sent' },
  { value: 'reviewed', label: 'Review received' },
  { value: 'skipped', label: 'Skipped' },
  { value: 'no-email', label: 'No email on file' },
];

const STATUS_STYLES: Record<ReviewRequestStatus, string> = {
  reviewed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  sent: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'not-sent': 'bg-amber-50 text-amber-900 border-amber-200',
  skipped: 'bg-stone-100 text-stone-600 border-stone-200',
  'no-email': 'bg-stone-100 text-stone-600 border-stone-200',
};

function shortDate(date: Date) {
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) });
}

function statusText(status: ReviewRequestStatus, sentAt: Date | null) {
  if (status === 'sent' && sentAt) return `Sent ${shortDate(sentAt)}`;
  return FILTERS.find((filter) => filter.value === status)!.label;
}

function StatusBadge({ status, sentAt }: { status: ReviewRequestStatus; sentAt: Date | null }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${STATUS_STYLES[status]}`}>
      {(status === 'sent' || status === 'reviewed') && <Check size={11} />}
      {statusText(status, sentAt)}
    </span>
  );
}

/**
 * Who has been asked for a review and who hasn't, one entry per buyer.
 * Nothing is emailed until the studio presses Send and confirms.
 */
export default function ReviewRequestList({ orders, material = 'all', onOpenOrder, onOrderUpdated, showToast }: ReviewRequestListProps) {
  // Null until loaded. Sending waits for it, so a buyer who already left a review isn't asked again.
  const [reviewedIds, setReviewedIds] = useState<Set<string> | null>(null);
  const [reviewedError, setReviewedError] = useState(false);
  const [reviewedAttempt, setReviewedAttempt] = useState(0);
  const [statusFilter, setStatusFilter] = useState<ReviewRequestStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [justSent, setJustSent] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    setReviewedError(false);
    fetch('/api/admin/reviewed-order-ids', { headers: getAdminAuthHeaders() })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (cancelled) return;
        if (Array.isArray(body?.ids)) setReviewedIds(new Set(body.ids.map(String)));
        else setReviewedError(true);
      })
      .catch(() => {
        if (!cancelled) setReviewedError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [reviewedAttempt]);

  const buyers = useMemo(() => {
    const current = orders.filter((order) => matchesMaterial(orderMaterial(order), material)).map((order) => {
      const sentAt = justSent[String(order?.id || order?.orderId)];
      return sentAt && !order.reviewRequestDispatchedAt ? { ...order, reviewRequestDispatchedAt: sentAt } : order;
    });
    return buildReviewRequests(current, reviewedIds || new Set());
  }, [orders, material, justSent, reviewedIds]);

  const matching = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    return buyers.filter((buyer) => {
      if (statusFilter !== 'all' && buyer.status !== statusFilter) return false;
      return !query || `${buyer.name} ${buyer.email} ${buyer.bags.map((bag) => bag.bagName).join(' ')}`.toLowerCase().includes(query);
    });
  }, [buyers, statusFilter, searchQuery]);

  const send = async (buyer: ReviewRequestBuyer, bag: ReviewRequestBag) => {
    const askedBefore = buyer.status === 'reviewed'
      ? `${buyer.name} has already left you a review. `
      : buyer.status === 'sent'
        ? `You already asked ${buyer.name} for a review${buyer.sentAt ? ` on ${shortDate(buyer.sentAt)}` : ''}. `
        : '';
    if (!window.confirm(`${askedBefore}Email ${buyer.name} (${bag.email}) a review request for their ${bag.bagName}?`)) return;
    setSendingId(bag.id);
    setErrors((prev) => ({ ...prev, [bag.id]: '' }));
    const answer = await readReply(
      fetch(`/api/orders/${encodeURIComponent(bag.id)}/review-request`, { method: 'POST', headers: getAdminAuthHeaders() })
    );
    if (answer.ok) {
      setJustSent((prev) => ({ ...prev, [bag.id]: new Date().toISOString() }));
      if (answer.body.order) onOrderUpdated(answer.body.order);
      // A buyer who has been asked moves down the list, often out of sight, so the page says it went out.
      showToast?.(`Review request sent to ${buyer.name}.`);
    } else {
      const why = whyNotSent(answer, 'The review request wasn’t sent. Check your connection and try again.');
      setErrors((prev) => ({ ...prev, [bag.id]: why }));
    }
    setSendingId(null);
  };

  const shown = showAll ? matching : matching.slice(0, SHOWN_AT_FIRST);

  return (
    <section aria-labelledby="review-requests-heading" className="bg-white rounded-2xl border border-stone-200/70 overflow-hidden" data-testid="review-requests">
      <div className="p-6 border-b border-stone-100">
        <h3 id="review-requests-heading" className="font-serif font-bold text-xl text-[#1C1917]">Review requests</h3>
        <p className="text-xs text-stone-500 mt-1">
          Who you’ve emailed to ask for a review. Buyers with more than one order are grouped together.
        </p>
        <div className="mt-5 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search review requests"
              placeholder="Search by name, email or bag"
              className="w-full min-h-[44px] pl-9 pr-3 bg-[#FAF8F5] border border-stone-200/80 rounded-xl text-xs text-[#1C1917] focus:outline-none focus:border-[#7A5D33]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ReviewRequestStatus | 'all')}
            aria-label="Filter review requests"
            className="min-h-[44px] px-3.5 bg-[#FAF8F5] border border-stone-200/80 rounded-xl text-xs font-medium text-[#1C1917] focus:outline-none focus:border-[#7A5D33]"
          >
            <option value="all">Everyone ({buyers.length})</option>
            {FILTERS.map(({ value, label }) => (
              <option key={value} value={value}>{label} ({buyers.filter((buyer) => buyer.status === value).length})</option>
            ))}
          </select>
        </div>
        {reviewedError && (
          <div className="mt-3 text-xs text-rose-700 flex flex-wrap items-center gap-2" role="alert">
            <AlertCircle size={14} />
            <span>Couldn’t check who has already left a review, so sending is paused.</span>
            <button type="button" onClick={() => setReviewedAttempt((n) => n + 1)} className="min-h-[44px] underline cursor-pointer">Try again</button>
          </div>
        )}
      </div>

      {shown.length === 0 ? (
        <p className="py-10 px-6 text-center text-xs text-stone-500">
          {buyers.length === 0 ? 'Buyers show here once their order has shipped, been delivered or been picked up.' : 'No buyers match your search.'}
        </p>
      ) : (
        <ul className="divide-y divide-stone-100">
          {shown.map((buyer) => (
            <li key={buyer.key} className="px-6 py-4" data-testid={`review-request-buyer-${buyer.bags[0].id}`}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-sm font-semibold text-[#1C1917] break-words min-w-0">{buyer.name}</span>
                <StatusBadge status={buyer.status} sentAt={buyer.sentAt} />
                {buyer.bags.length > 1 && <span className="text-xs text-stone-500">{buyer.bags.length} orders</span>}
              </div>
              {buyer.email && <div className="text-xs text-stone-500 break-all">{buyer.email}</div>}
              <ul className={buyer.bags.length > 1 ? 'mt-2 pl-3 border-l-2 border-stone-100' : 'mt-1'}>
                {buyer.bags.map((bag) => (
                  <li key={bag.id} className="flex flex-wrap items-center justify-between gap-x-4" data-testid={`review-request-${bag.id}`}>
                    <button type="button" onClick={() => onOpenOrder(bag.order)} className="min-h-[44px] min-w-0 text-left text-xs text-stone-700 hover:underline cursor-pointer">
                      {bag.bagName}
                      {bag.finishedAt && <span className="text-stone-500">, {bag.finishedHow} {shortDate(bag.finishedAt)}</span>}
                      {bag.material !== 'crochet' && (
                        <span className="ml-2 px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap bg-[#EFE5D3]/60 text-[#6B4423] border-[#8E663A]/30" data-testid={`review-request-material-${bag.id}`}>
                          {MATERIAL_LABEL[bag.material]}
                        </span>
                      )}
                    </button>
                    <span className="flex items-center gap-3">
                      {buyer.bags.length > 1 && <StatusBadge status={bag.status} sentAt={bag.sentAt} />}
                      {bag.status === 'not-sent' && (
                        <button
                          type="button"
                          onClick={() => send(buyer, bag)}
                          disabled={Boolean(sendingId) || !reviewedIds}
                          className="min-h-[44px] px-4 rounded-lg bg-[#1C1917] text-white text-xs hover:bg-[#7A5D33] transition-colors disabled:opacity-50 cursor-pointer"
                          data-testid={`review-request-send-${bag.id}`}
                        >
                          {sendingId === bag.id ? 'Sending…' : 'Send'}
                        </button>
                      )}
                    </span>
                    {errors[bag.id] && <span className="w-full text-xs text-rose-700 pb-2" role="alert">{errors[bag.id]}</span>}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      {matching.length > SHOWN_AT_FIRST && (
        <button type="button" onClick={() => setShowAll((value) => !value)} className="px-6 min-h-[44px] text-xs text-[#7A5D33] hover:underline cursor-pointer">
          {showAll ? 'Show fewer' : `Show all ${matching.length}`}
        </button>
      )}
    </section>
  );
}
