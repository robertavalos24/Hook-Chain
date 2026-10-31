export type OrderPaymentType = 'deposit' | 'balance' | 'other';
export type OrderPaymentStatus = 'unpaid' | 'deposit_paid' | 'paid_in_full';

export type OrderActivityAction =
  | 'status_change'
  | 'payment_added'
  | 'payment_edited'
  | 'payment_deleted'
  | 'balance_link_sent'
  | 'details_edited'
  | 'order_created';

export interface OrderActivityChange {
  field: string;
  oldValue: string;
  newValue: string;
}

export interface OrderActivityLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: OrderActivityAction;
  summary: string;
  oldValue?: string;
  newValue?: string;
  changes?: OrderActivityChange[];
}

export interface OrderPaymentEditHistoryEntry {
  changedBy: string;
  changedAt: string;
  oldAmount: number;
  newAmount: number;
}

export interface OrderPaymentEntry {
  id?: string;
  amount: number;
  date: string;
  method: string;
  squarePaymentId: string | null;
  type: OrderPaymentType;
  note?: string;
  editHistory?: OrderPaymentEditHistoryEntry[];
}

export interface NormalizedOrderPayments {
  total: number;
  payments: OrderPaymentEntry[];
  amountPaid: number;
  balanceDue: number;
  paymentStatus: OrderPaymentStatus;
  depositDisplayAmount: number;
  depositOwed: number;
  activityLog: OrderActivityLogEntry[];
}

export function roundCurrency(val: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

export function normalizeOrderActivityLog(rawLogOrOrder: any): OrderActivityLogEntry[] {
  const rawLog = Array.isArray(rawLogOrOrder)
    ? rawLogOrOrder
    : Array.isArray(rawLogOrOrder?.activityLog)
    ? rawLogOrOrder.activityLog
    : null;
  if (!rawLog) return [];
  return rawLog
    .filter((entry) => entry && typeof entry === 'object')
    .map((entry: any, idx: number): OrderActivityLogEntry => ({
      id: String(entry.id || `act_${idx + 1}`),
      timestamp: String(entry.timestamp || entry.changedAt || new Date().toISOString()),
      actor: String(entry.actor || entry.changedBy || 'Studio Admin'),
      action: (entry.action as OrderActivityAction) || 'details_edited',
      summary: String(entry.summary || 'Order updated'),
      ...(entry.oldValue !== undefined ? { oldValue: String(entry.oldValue) } : {}),
      ...(entry.newValue !== undefined ? { newValue: String(entry.newValue) } : {}),
      ...(Array.isArray(entry.changes)
        ? {
            changes: entry.changes.map((c: any) => ({
              field: String(c?.field || 'field'),
              oldValue: String(c?.oldValue ?? ''),
              newValue: String(c?.newValue ?? ''),
            })),
          }
        : {}),
    }));
}

export function createActivityLogEntry(params: {
  actor?: string;
  action: OrderActivityAction;
  summary: string;
  oldValue?: string;
  newValue?: string;
  changes?: OrderActivityChange[];
  timestamp?: string;
}): OrderActivityLogEntry {
  const ts = params.timestamp || new Date().toISOString();
  return {
    id: `act_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    timestamp: ts,
    actor: String(params.actor || 'Studio Admin').trim(),
    action: params.action,
    summary: params.summary,
    ...(params.oldValue !== undefined ? { oldValue: String(params.oldValue) } : {}),
    ...(params.newValue !== undefined ? { newValue: String(params.newValue) } : {}),
    ...(params.changes && params.changes.length > 0 ? { changes: params.changes } : {}),
  };
}

/**
 * Normalizes any order object (new or legacy) into the unified payment model:
 * - total
 * - payments (each entry has amount, date, method, squarePaymentId, type: "deposit" | "balance" | "other", note?, editHistory?)
 * - amountPaid (worked out from payments list)
 * - balanceDue (worked out from total - amountPaid)
 * - paymentStatus: "unpaid" | "deposit_paid" | "paid_in_full"
 *
 * Legacy fields (depositAmount, depositPaid, amountPaid, remainingBalance, status "Deposit Paid" / "Deposit_Paid")
 * are read when `payments` is missing, and are NEVER deleted from the order.
 */
export function normalizeOrderPayments(order: any): NormalizedOrderPayments {
  if (!order || typeof order !== 'object') {
    return {
      total: 0,
      payments: [],
      amountPaid: 0,
      balanceDue: 0,
      paymentStatus: 'unpaid',
      depositDisplayAmount: 0,
      depositOwed: 0,
      activityLog: [],
    };
  }

  // 1. Determine total order price from unified or legacy fields
  const rawTotalCandidates = [
    order.total,
    order.totalPrice,
    order.totalAmount,
    order.customPrice,
    order.retailPrice,
    order.price,
    order.amount,
  ];
  let resolvedTotal = 0;
  for (const candidate of rawTotalCandidates) {
    const parsed = Number(candidate);
    if (Number.isFinite(parsed) && parsed > 0) {
      resolvedTotal = roundCurrency(parsed);
      break;
    }
  }

  const fallbackDate =
    order.createdAt ||
    order.timestamp ||
    order.date ||
    new Date().toISOString();

  // 2. Normalize existing payments list if present, otherwise synthesize from legacy fields
  let payments: OrderPaymentEntry[] = [];
  if (Array.isArray(order.payments)) {
    payments = order.payments
      .map((p: any, idx: number): OrderPaymentEntry => {
        const amt = roundCurrency(Number(p?.amount ?? 0));
        const rawType = String(p?.type || '').toLowerCase();
        const type: OrderPaymentType =
          rawType === 'deposit' || rawType === 'balance' || rawType === 'other'
            ? (rawType as OrderPaymentType)
            : idx === 0
            ? 'deposit'
            : 'other';
        const editHistory: OrderPaymentEditHistoryEntry[] | undefined = Array.isArray(
          p?.editHistory
        )
          ? p.editHistory.map((h: any) => ({
              changedBy: String(h?.changedBy || 'Studio Admin'),
              changedAt: String(h?.changedAt || fallbackDate),
              oldAmount: roundCurrency(Number(h?.oldAmount ?? 0)),
              newAmount: roundCurrency(Number(h?.newAmount ?? 0)),
            }))
          : undefined;
        return {
          id: p?.id || `pay_${idx + 1}`,
          amount: amt,
          date: String(p?.date || fallbackDate),
          method: String(p?.method || 'square'),
          squarePaymentId: p?.squarePaymentId ? String(p.squarePaymentId) : null,
          type,
          ...(p?.note ? { note: String(p.note) } : {}),
          ...(editHistory && editHistory.length > 0 ? { editHistory } : {}),
        };
      })
      .filter((p: OrderPaymentEntry) => p.amount > 0);
  } else {
    // Legacy order compatibility (only when order.payments is not an array):
    // inspect depositPaid, amountPaid, depositAmount, remainingBalance, and status
    const rawStatus = String(order.status || order.paymentStatus || '').trim().toLowerCase();
    const isLegacyDepositStatus =
      rawStatus === 'deposit paid' ||
      rawStatus === 'deposit_paid' ||
      rawStatus.includes('deposit');
    const isLegacyPaidFullStatus =
      rawStatus === 'paid in full' ||
      rawStatus === 'paid_in_full' ||
      rawStatus === 'paid & complete' ||
      rawStatus === 'completed';

    const hasExplicitRemaining =
      order.remainingBalance !== undefined &&
      order.remainingBalance !== null &&
      order.remainingBalance !== '' &&
      Number.isFinite(Number(order.remainingBalance));
    const explicitRemaining = hasExplicitRemaining ? roundCurrency(Number(order.remainingBalance)) : null;

    let legacyPaidAmount = 0;

    if (typeof order.amountPaid === 'number' && Number.isFinite(order.amountPaid) && order.amountPaid >= 0) {
      legacyPaidAmount = roundCurrency(order.amountPaid);
    } else if (typeof order.depositPaid === 'number' && Number.isFinite(order.depositPaid) && order.depositPaid > 0) {
      legacyPaidAmount = roundCurrency(order.depositPaid);
    } else if (typeof order.depositAmount === 'number' && Number.isFinite(order.depositAmount) && order.depositAmount > 0) {
      // Only treat depositAmount as paid if depositPaid !== false and status isn't explicitly unpaid
      if (order.depositPaid !== false && rawStatus !== 'unpaid') {
        legacyPaidAmount = roundCurrency(order.depositAmount);
      }
    } else if (order.depositPaid === true) {
      if (explicitRemaining !== null && resolvedTotal > 0) {
        legacyPaidAmount = Math.max(0, roundCurrency(resolvedTotal - explicitRemaining));
      } else if (resolvedTotal > 0) {
        legacyPaidAmount = roundCurrency(resolvedTotal * 0.5);
      }
    } else if (isLegacyDepositStatus && resolvedTotal > 0) {
      if (explicitRemaining !== null && explicitRemaining > 0 && explicitRemaining < resolvedTotal) {
        legacyPaidAmount = roundCurrency(resolvedTotal - explicitRemaining);
      } else {
        legacyPaidAmount = roundCurrency(resolvedTotal * 0.5);
      }
    } else if (explicitRemaining !== null && resolvedTotal > 0 && explicitRemaining < resolvedTotal && explicitRemaining >= 0) {
      // If remainingBalance is explicitly less than total, infer paid amount
      if (rawStatus !== 'unpaid') {
        legacyPaidAmount = roundCurrency(resolvedTotal - explicitRemaining);
      }
    } else if (isLegacyPaidFullStatus && resolvedTotal > 0 && explicitRemaining === null) {
      legacyPaidAmount = resolvedTotal;
    }

    // If total wasn't set on a legacy order, infer from legacyPaidAmount + remainingBalance
    if (resolvedTotal <= 0 && legacyPaidAmount > 0) {
      resolvedTotal = roundCurrency(legacyPaidAmount + (explicitRemaining || 0));
    }

    if (legacyPaidAmount > 0) {
      const sqId = order.squarePaymentId || order.paymentId || null;
      const inferredMethod = sqId
        ? 'square'
        : String(order.paymentMethod || order.tenderType || 'recorded').toLowerCase();
      const entryType: OrderPaymentType = 'deposit';
      payments = [
        {
          id: 'legacy_payment_1',
          amount: legacyPaidAmount,
          date: String(fallbackDate),
          method: inferredMethod,
          squarePaymentId: sqId ? String(sqId) : null,
          type: entryType,
        },
      ];
    }
  }

  // 3. Compute amountPaid and balanceDue strictly from the payments list every time
  const amountPaid = roundCurrency(
    payments.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0)
  );
  const total = resolvedTotal > 0 ? resolvedTotal : amountPaid;
  const balanceDue = Math.max(0, roundCurrency(total - amountPaid));

  // 4. Determine canonical paymentStatus
  let paymentStatus: OrderPaymentStatus = 'unpaid';
  if (total > 0 && balanceDue <= 0.009 && amountPaid > 0) {
    paymentStatus = 'paid_in_full';
  } else if (amountPaid > 0) {
    paymentStatus = 'deposit_paid';
  } else {
    paymentStatus = 'unpaid';
  }

  // Deposit/paid amount for display ("Deposit $X · Balance due $Y" and "Total deposit paid")
  // Always worked out from the payments list so adding, editing, or deleting any payment updates immediately
  const depositDisplayAmount = amountPaid;

  // Deposit owed for unpaid orders (allows admin to customize the deposit amount the customer owes before any payment is made)
  const rawDepositOwed = Number(
    order.depositOwed ?? (!Array.isArray(order.payments) ? order.depositAmount : 0) ?? 0
  );
  const depositOwed =
    amountPaid === 0 && Number.isFinite(rawDepositOwed) && rawDepositOwed > 0
      ? roundCurrency(rawDepositOwed)
      : balanceDue;

  const activityLog = normalizeOrderActivityLog(order.activityLog);

  return {
    total,
    payments,
    amountPaid,
    balanceDue,
    paymentStatus,
    depositDisplayAmount,
    depositOwed,
    activityLog,
  };
}

/**
 * Returns an order object enriched with the unified payment fields while preserving
 * all legacy fields synchronized with the computed totals.
 */
export function applyOrderPaymentFields<T extends Record<string, any>>(order: T): T & NormalizedOrderPayments {
  const normalized = normalizeOrderPayments(order);
  return {
    ...order,
    total: normalized.total,
    payments: normalized.payments,
    amountPaid: normalized.amountPaid,
    balanceDue: normalized.balanceDue,
    paymentStatus: normalized.paymentStatus,
    activityLog: normalized.activityLog,
    // Keep legacy fields synchronized with the computed values so no screen ever reads a stale stored number
    totalPrice: order.totalPrice ?? normalized.total,
    totalAmount: order.totalAmount ?? normalized.total,
    customPrice: order.customPrice ?? normalized.total,
    depositAmount: normalized.amountPaid,
    depositOwed: normalized.depositOwed,
    depositPaid: normalized.amountPaid > 0,
    remainingBalance: normalized.balanceDue,
    depositDisplayAmount: normalized.depositDisplayAmount,
  };
}

