import React, { useMemo, useState } from 'react';
import {
  DollarSign,
  TrendingUp,
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  Link2,
  Printer,
  ArrowUpRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  normalizeOrderPayments,
  roundCurrency,
  OrderPaymentEntry,
} from '../lib/orderPayments';

export type MoneyTimeRange = 'week' | 'month' | 'all';

export interface MoneyChartBucket {
  key: string;
  label: string;
  amount: number;
  count: number;
}

export interface FlattenedOrderPayment {
  orderId: string;
  customerName: string;
  bagName: string;
  payment: OrderPaymentEntry;
  timestamp: number;
  dateStr: string;
}

export interface MoneyDashboardMetrics {
  depositsCollectedAllTime: number;
  depositsCollectedInRange: number;
  balancesStillOwed: number;
  paidThisWeek: number;
  paidThisMonth: number;
  ordersWithBalanceCount: number;
  paidInFullOrdersCount: number;
  totalOrdersCount: number;
  chartBuckets: MoneyChartBucket[];
  paymentsInRange: FlattenedOrderPayment[];
}

function isDonationOrder(order: any): boolean {
  if (!order) return false;
  const s = String(order.status || '').toLowerCase();
  const type = String(order.orderType || order.tenderType || '').toUpperCase();
  const notes = String(order.notes || '').toLowerCase();
  const cust = String(order.customerName || '').toLowerCase();
  return (
    s.includes('donat') ||
    type === 'DONATION' ||
    notes.includes('tender: donation') ||
    notes.includes('[tax write-off donation]') ||
    notes.includes('charitable bag donation') ||
    cust.includes('(donation)') ||
    order.customerContact === 'Donation'
  );
}

function parsePaymentTimestamp(dateVal: any, fallbackOrderDate?: any): number {
  const tryParse = (v: any): number => {
    if (!v) return 0;
    const str = String(v).trim();
    if (!str) return 0;
    // Handle YYYY-MM-DD safely in local/UTC noon
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      const t = new Date(`${str}T12:00:00Z`).getTime();
      return Number.isNaN(t) ? 0 : t;
    }
    const t = new Date(str).getTime();
    return Number.isNaN(t) ? 0 : t;
  };

  return (
    tryParse(dateVal) ||
    tryParse(fallbackOrderDate) ||
    Date.now()
  );
}

/** An amount as the owner reads it: $1,234.50. */
export function dollars(amount: unknown): string {
  const n = Number(amount);
  return `$${(Number.isFinite(n) ? n : 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function getStartOfWeekTimestamp(refDate = new Date()): number {
  const d = new Date(refDate);
  // Start of current week (Sunday 00:00:00 local time, or last 7 days window)
  const day = d.getDay();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - day);
  return d.getTime();
}

export function getStartOfMonthTimestamp(refDate = new Date()): number {
  const d = new Date(refDate.getFullYear(), refDate.getMonth(), 1, 0, 0, 0, 0);
  return d.getTime();
}

/**
 * Computes all Money Dashboard metrics strictly from each order's normalized `payments` list.
 * Never trusts stale stored summary fields.
 */
export function computeMoneyDashboardMetrics(
  orders: any[],
  range: MoneyTimeRange = 'all',
  nowDate: Date = new Date()
): MoneyDashboardMetrics {
  const startOfWeek = getStartOfWeekTimestamp(nowDate);
  const startOfMonth = getStartOfMonthTimestamp(nowDate);

  let depositsCollectedAllTime = 0;
  let depositsCollectedInRange = 0;
  let balancesStillOwed = 0;
  let paidThisWeek = 0;
  let paidThisMonth = 0;
  let ordersWithBalanceCount = 0;
  let paidInFullOrdersCount = 0;
  let totalOrdersCount = 0;

  const allPayments: FlattenedOrderPayment[] = [];

  (orders || []).forEach((order) => {
    if (!order || isDonationOrder(order)) return;
    totalOrdersCount += 1;

    const norm = normalizeOrderPayments(order);
    depositsCollectedAllTime = roundCurrency(
      depositsCollectedAllTime + norm.amountPaid
    );
    balancesStillOwed = roundCurrency(balancesStillOwed + norm.balanceDue);

    if (norm.balanceDue > 0.009) {
      ordersWithBalanceCount += 1;
    } else if (norm.paymentStatus === 'paid_in_full' || norm.total > 0) {
      paidInFullOrdersCount += 1;
    }

    const orderId = String(order.id || order.orderId || '');
    const customerName = String(order.customerName || 'No name');
    const bagName = String(
      order.recipeName ||
        order.bagName ||
        order.model ||
        order.baseModel ||
        'Custom order'
    );

    norm.payments.forEach((payment) => {
      const amt = roundCurrency(Number(payment.amount));
      if (!Number.isFinite(amt) || amt <= 0) return;

      const ts = parsePaymentTimestamp(
        payment.date,
        order.createdAt || order.date
      );
      const dateStr = new Date(ts).toISOString().slice(0, 10);

      if (ts >= startOfWeek) {
        paidThisWeek = roundCurrency(paidThisWeek + amt);
      }
      if (ts >= startOfMonth) {
        paidThisMonth = roundCurrency(paidThisMonth + amt);
      }

      const inSelectedRange =
        range === 'all'
          ? true
          : range === 'week'
          ? ts >= startOfWeek
          : ts >= startOfMonth;

      if (inSelectedRange) {
        depositsCollectedInRange = roundCurrency(
          depositsCollectedInRange + amt
        );
      }

      allPayments.push({
        orderId,
        customerName,
        bagName,
        payment,
        timestamp: ts,
        dateStr,
      });
    });
  });

  allPayments.sort((a, b) => b.timestamp - a.timestamp);

  const paymentsInRange = allPayments.filter((item) => {
    if (range === 'week') return item.timestamp >= startOfWeek;
    if (range === 'month') return item.timestamp >= startOfMonth;
    return true;
  });

  // Build chart buckets for payments over time
  const chartBuckets: MoneyChartBucket[] = [];

  if (range === 'week') {
    // 7 daily buckets from startOfWeek
    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(d.getDate() + i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'numeric',
        day: 'numeric',
      });
      chartBuckets.push({ key, label, amount: 0, count: 0 });
    }
    paymentsInRange.forEach((p) => {
      const bucket = chartBuckets.find((b) => b.key === p.dateStr);
      if (bucket) {
        bucket.amount = roundCurrency(bucket.amount + p.payment.amount);
        bucket.count += 1;
      }
    });
  } else if (range === 'month') {
    // Daily buckets for the current month up to today (or end of month)
    const year = nowDate.getFullYear();
    const month = nowDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day, 12, 0, 0);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
      chartBuckets.push({ key, label, amount: 0, count: 0 });
    }
    paymentsInRange.forEach((p) => {
      const bucket = chartBuckets.find((b) => b.key === p.dateStr);
      if (bucket) {
        bucket.amount = roundCurrency(bucket.amount + p.payment.amount);
        bucket.count += 1;
      }
    });
  } else {
    // All time: group by day or month depending on spread (up to last 8 active dates/months)
    const map = new Map<string, { label: string; amount: number; count: number }>();
    const chronological = [...allPayments].sort((a, b) => a.timestamp - b.timestamp);

    chronological.forEach((p) => {
      const key = p.dateStr;
      const d = new Date(p.timestamp);
      const label = d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
      const existing = map.get(key) || { label, amount: 0, count: 0 };
      existing.amount = roundCurrency(existing.amount + p.payment.amount);
      existing.count += 1;
      map.set(key, existing);
    });

    if (map.size === 0) {
      const todayKey = nowDate.toISOString().slice(0, 10);
      chartBuckets.push({
        key: todayKey,
        label: nowDate.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        }),
        amount: 0,
        count: 0,
      });
    } else {
      Array.from(map.entries())
        .slice(-14)
        .forEach(([key, val]) => {
          chartBuckets.push({
            key,
            label: val.label,
            amount: val.amount,
            count: val.count,
          });
        });
    }
  }

  return {
    depositsCollectedAllTime,
    depositsCollectedInRange,
    balancesStillOwed,
    paidThisWeek,
    paidThisMonth,
    ordersWithBalanceCount,
    paidInFullOrdersCount,
    totalOrdersCount,
    chartBuckets,
    paymentsInRange,
  };
}

interface MoneyDashboardProps {
  orders: any[];
  isLoading?: boolean;
  onNavigateToOwed?: () => void;
  onOpenSendBalanceLink?: (order: any) => void;
  onOpenPrintInvoice?: (order: any) => void;
  onSelectOrder?: (order: any) => void;
}

export const MoneyDashboard: React.FC<MoneyDashboardProps> = ({
  orders,
  isLoading = false,
  onNavigateToOwed,
  onOpenSendBalanceLink,
  onOpenPrintInvoice,
  onSelectOrder,
}) => {
  const [timeRange, setTimeRange] = useState<MoneyTimeRange>('all');
  const waitingForLedger = Boolean(isLoading) && (!Array.isArray(orders) || orders.length === 0);
  const moneyText = (amount: number) =>
    waitingForLedger ? '—' : dollars(amount);

  const metrics = useMemo(
    () => computeMoneyDashboardMetrics(orders, timeRange),
    [orders, timeRange]
  );

  /** The eight orders that have owed money the longest. */
  const owedRows = useMemo(
    () =>
      (orders || [])
        .filter((o) => o && !isDonationOrder(o) && normalizeOrderPayments(o).balanceDue > 0.009)
        .sort((a, b) => {
          const tA = new Date(a.createdAt || a.date || 0).getTime() || 0;
          const tB = new Date(b.createdAt || b.date || 0).getTime() || 0;
          return tA - tB;
        })
        .slice(0, 8)
        .map((order) => ({
          order,
          norm: normalizeOrderPayments(order),
          name: String(order.customerName || 'No name'),
          bag: String(order.recipeName || order.bagName || order.model || 'Custom order'),
        })),
    [orders]
  );

  /** What can be done about an order that owes money. The same three buttons in the table and in the stacked rows.
      The stacked rows leave the small pictures off so all three fit side by side on a phone. */
  const owedButtons = (order: any, size: string, pictures = true) => (
    <>
      {onOpenSendBalanceLink && (
        <button
          type="button"
          onClick={() => onOpenSendBalanceLink(order)}
          className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-[#7A5D33] hover:bg-[#006666] text-white font-semibold transition-colors cursor-pointer ${size}`}
        >
          {pictures && <Link2 size={11} />}
          <span>Send balance link</span>
        </button>
      )}
      {onOpenPrintInvoice && (
        <button
          type="button"
          onClick={() => onOpenPrintInvoice(order)}
          className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-200 font-semibold transition-colors cursor-pointer ${size}`}
        >
          {pictures && <Printer size={11} />}
          <span>Print invoice</span>
        </button>
      )}
      {onSelectOrder && (
        <button
          type="button"
          onClick={() => onSelectOrder(order)}
          className={`whitespace-nowrap rounded-lg text-stone-600 hover:text-stone-900 hover:bg-stone-100 cursor-pointer ${size}`}
        >
          Details
        </button>
      )}
    </>
  );

  const displayedDepositsCollected =
    timeRange === 'all'
      ? metrics.depositsCollectedAllTime
      : metrics.depositsCollectedInRange;

  return (
    <div data-testid="money-dashboard" className="space-y-6">
      {/* Header & Range Toggle */}
      <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="p-2 rounded-xl bg-teal-50 text-[#7A5D33] border border-teal-100">
              <DollarSign size={18} />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-serif font-bold text-xl text-[#1C1917]">
                  Money
                </h3>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                What's come in and what's still owed, worked out from each order's payments.
              </p>
            </div>
          </div>
        </div>

        {/* This Week / This Month / All Time Toggle */}
        <div
          data-testid="money-range-toggle"
          className="inline-flex items-center bg-[#FAF8F5] p-1 rounded-xl border border-stone-200 self-start sm:self-auto"
        >
          {(
            [
              { id: 'week', label: 'This week' },
              { id: 'month', label: 'This month' },
              { id: 'all', label: 'All time' },
            ] as const
          ).map((tab) => {
            const active = timeRange === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`money-range-${tab.id}`}
                onClick={() => setTimeRange(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#1C1917] text-white shadow-2xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4 Core Financial Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: every payment received in the chosen period (deposits, balances and full payments) */}
        <div
          data-testid="money-card-deposits-collected"
          className="bg-white p-5 rounded-2xl border border-emerald-200/90 shadow-2xs flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-500 font-semibold">
              Money collected
            </span>
            <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
              <CheckCircle2 size={14} />
            </span>
          </div>
          <div className="mt-3">
            <div
              data-testid="money-deposits-collected-value"
              className="text-2xl sm:text-3xl font-bold text-emerald-900"
            >
              {moneyText(displayedDepositsCollected)}
            </div>
            <div className="mt-1 flex items-center justify-between text-[11px] text-stone-500">
              <span>
                {timeRange === 'week'
                  ? 'Every payment this week'
                  : timeRange === 'month'
                  ? 'Every payment this month'
                  : `Every payment so far (${metrics.totalOrdersCount} ${metrics.totalOrdersCount === 1 ? 'order' : 'orders'})`}
              </span>
              {timeRange !== 'all' && (
                <span className="text-emerald-800 font-semibold">
                  All time: {moneyText(metrics.depositsCollectedAllTime)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Card 2: Balances Still Owed */}
        <div
          data-testid="money-card-balances-owed"
          className="bg-white p-5 rounded-2xl border border-amber-300/90 shadow-2xs flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-500 font-semibold">
              Still owed to you
            </span>
            <span className="p-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
              <AlertCircle size={14} />
            </span>
          </div>
          <div className="mt-3">
            <div
              data-testid="money-balances-owed-value"
              className="text-2xl sm:text-3xl font-bold text-amber-900"
            >
              {moneyText(metrics.balancesStillOwed)}
            </div>
            <div className="mt-1 flex items-center justify-between text-[11px] text-stone-500">
              <span>
                Across {metrics.ordersWithBalanceCount}{' '}
                {metrics.ordersWithBalanceCount === 1 ? 'order' : 'orders'}
              </span>
              {onNavigateToOwed && metrics.ordersWithBalanceCount > 0 && (
                <button
                  type="button"
                  onClick={onNavigateToOwed}
                  className="text-[#7A5D33] hover:underline font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <span>See who owes</span>
                  <ArrowUpRight size={11} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Card 3: Paid This Week */}
        <div
          data-testid="money-card-paid-this-week"
          className="bg-white p-5 rounded-2xl border border-stone-200 shadow-2xs flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-500 font-semibold">
              Paid this week
            </span>
            <span className="p-1.5 rounded-lg bg-teal-50 text-[#7A5D33] border border-teal-200">
              <Clock size={14} />
            </span>
          </div>
          <div className="mt-3">
            <div
              data-testid="money-paid-this-week-value"
              className="text-2xl sm:text-3xl font-bold text-[#1C1917]"
            >
              {moneyText(metrics.paidThisWeek)}
            </div>
            <div className="mt-1 text-[11px] text-stone-500">
              Payments received since Sunday
            </div>
          </div>
        </div>

        {/* Card 4: Paid This Month */}
        <div
          data-testid="money-card-paid-this-month"
          className="bg-white p-5 rounded-2xl border border-stone-200 shadow-2xs flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-500 font-semibold">
              Paid this month
            </span>
            <span className="p-1.5 rounded-lg bg-stone-100 text-stone-700 border border-stone-200">
              <Calendar size={14} />
            </span>
          </div>
          <div className="mt-3">
            <div
              data-testid="money-paid-this-month-value"
              className="text-2xl sm:text-3xl font-bold text-[#1C1917]"
            >
              {moneyText(metrics.paidThisMonth)}
            </div>
            <div className="mt-1 text-[11px] text-stone-500">
              Payments received this month
            </div>
          </div>
        </div>
      </div>

      {/* Small Chart of Payments Over Time + Recent Payments Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Payments Over Time Chart */}
        <div
          data-testid="money-payments-chart-card"
          className="lg:col-span-2 bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 shadow-2xs flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp size={16} className="text-[#7A5D33]" />
                <h4 className="font-serif font-bold text-base text-[#1C1917]">
                  Payments over time (
                  {timeRange === 'week'
                    ? 'this week'
                    : timeRange === 'month'
                    ? 'this month'
                    : 'all time'}
                  )
                </h4>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Every payment you recorded: Square, cash, Zelle and card in person.
              </p>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-stone-400 block">
                Total
              </span>
              <span className="text-sm font-bold text-[#7A5D33]">
                {dollars(metrics.depositsCollectedInRange)}
              </span>
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={metrics.chartBuckets}
                margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E7E5E4"
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#57534E' }}
                  axisLine={{ stroke: '#D6D3D1' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => `$${v}`}
                  tick={{ fontSize: 11, fill: '#57534E' }}
                  axisLine={false}
                  tickLine={false}
                  width={52}
                />
                <Tooltip
                  formatter={(value: any) => [
                    dollars(value),
                    'Payments collected',
                  ]}
                  contentStyle={{
                    backgroundColor: '#FAF8F5',
                    borderColor: '#D6D3D1',
                    borderRadius: '12px',
                    fontSize: '12px',
                    fontFamily: 'Space Grotesk, monospace',
                  }}
                />
                <Bar
                  dataKey="amount"
                  fill="#7A5D33"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={44}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Accessible bucket summary pills */}
          <div className="mt-4 pt-3 border-t border-stone-100 flex flex-wrap items-center gap-2">
            {metrics.chartBuckets
              .filter((b) => b.amount > 0)
              .slice(-6)
              .map((bucket) => (
                <span
                  key={bucket.key}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF8F5] border border-stone-200 text-[11px] text-stone-700"
                >
                  <span className="text-stone-500">{bucket.label}:</span>
                  <strong className="text-stone-900">
                    {dollars(bucket.amount)}
                  </strong>
                </span>
              ))}
          </div>
        </div>

        {/* Recent Payments Feed in Selected Range */}
        <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 shadow-2xs flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100">
            <h4 className="font-serif font-bold text-base text-[#1C1917]">
              Payments in this period ({metrics.paymentsInRange.length})
            </h4>
            <span className="text-[11px] text-stone-500">
              Newest first
            </span>
          </div>

          <div className="divide-y divide-stone-100 overflow-y-auto max-h-64 flex-1 mt-2">
            {metrics.paymentsInRange.length === 0 ? (
              <div className="py-10 text-center text-xs text-stone-400 font-serif italic">
                No payments recorded in this period.
              </div>
            ) : (
              metrics.paymentsInRange.slice(0, 12).map((item, idx) => (
                <div
                  key={`${item.orderId}_${item.payment.id || idx}`}
                  className="py-2.5 flex items-start justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-stone-900 truncate">
                      {item.customerName},{' '}
                      <span className="font-normal text-stone-600">
                        {item.bagName}
                      </span>
                    </div>
                    <div className="text-[10.5px] text-stone-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                      <span>
                        <span className="capitalize">{item.payment.method}</span>,{' '}
                        {String(item.payment.type || '').toLowerCase()}, {item.dateStr}
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-bold text-emerald-800">
                      +{dollars(item.payment.amount)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
          {metrics.paymentsInRange.length > 12 && (
            <p data-testid="money-payments-cut-note" className="pt-2 text-[11px] text-stone-500">
              Showing the newest 12 of {metrics.paymentsInRange.length}.
            </p>
          )}
        </div>
      </div>

      {/* Orders that still owe money (the 8 oldest) */}
      <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-100">
          <div>
            <h4 className="font-serif font-bold text-base text-[#1C1917]">
              Orders with a balance still owed ({metrics.ordersWithBalanceCount})
            </h4>
            <p className="text-xs text-stone-500 mt-0.5">
              Oldest first, so you can collect before shipping or pickup.
              {metrics.ordersWithBalanceCount > 8 ? ` Showing the 8 oldest of ${metrics.ordersWithBalanceCount}.` : ''}
            </p>
          </div>
          {onNavigateToOwed && (
            <button
              type="button"
              onClick={onNavigateToOwed}
              className="px-3.5 py-1.5 rounded-xl bg-[#1C1917] hover:bg-[#7A5D33] text-white text-xs font-semibold transition-colors cursor-pointer self-start sm:self-auto"
            >
              See all orders that owe
            </button>
          )}
        </div>

        {/* Where there is room for columns this is a table. On a phone, or an iPad with the menu beside it, each
            order is a short stacked row instead, so the balance and the buttons are never cut off. */}
        <div className="@container mt-3" data-testid="money-owed-list">
          <table className="hidden @4xl:table w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-stone-200 text-[10.5px] text-stone-500">
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3">Bag</th>
                <th className="py-2.5 px-3">Total</th>
                <th className="py-2.5 px-3">Paid</th>
                <th className="py-2.5 px-3">Balance due</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {owedRows.map(({ order, name, bag, norm }) => (
                <tr key={order.id} className="hover:bg-stone-50/80">
                  <td className="py-2.5 px-3 font-medium text-stone-900">{name}</td>
                  <td className="py-2.5 px-3 text-stone-700">{bag}</td>
                  <td className="py-2.5 px-3 whitespace-nowrap">{dollars(norm.total)}</td>
                  <td className="py-2.5 px-3 whitespace-nowrap text-emerald-800 font-semibold">{dollars(norm.amountPaid)}</td>
                  <td data-testid="money-owed-balance" className="py-2.5 px-3 whitespace-nowrap text-amber-900 font-bold">
                    {dollars(norm.balanceDue)}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <div className="inline-flex items-center gap-1.5 justify-end">{owedButtons(order, 'px-2.5 py-1 text-[11px]')}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="@4xl:hidden divide-y divide-stone-100 text-xs">
            {owedRows.map(({ order, name, bag, norm }) => (
              <li key={order.id} className="py-3 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-stone-900 truncate">{name}</div>
                    <div className="text-stone-600 truncate">{bag}</div>
                    <div className="text-[11px] text-stone-500 mt-0.5">
                      Paid {dollars(norm.amountPaid)} of {dollars(norm.total)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div data-testid="money-owed-balance" className="text-sm font-bold text-amber-900">
                      {dollars(norm.balanceDue)}
                    </div>
                    <div className="text-[11px] text-stone-500">still owed</div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">{owedButtons(order, 'min-h-[40px] px-3 py-1.5 text-xs', false)}</div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
