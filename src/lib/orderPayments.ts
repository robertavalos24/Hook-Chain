export type OrderPaymentType = 'deposit' | 'balance' | 'other';
export type OrderPaymentStatus = 'unpaid' | 'deposit_paid' | 'paid_in_full';

export interface OrderPaymentEntry {
  id?: string;
  amount: number;
  date: string;
  method: string;
  squarePaymentId: string | null;
  type: OrderPaymentType;
  note?: string;
}

export interface NormalizedOrderPayments {
  total: number;
  payments: OrderPaymentEntry[];
  amountPaid: number;
  balanceDue: number;
  paymentStatus: OrderPaymentStatus;
  depositDisplayAmount: number;
}

export function roundCurrency(val: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

/**
 * Normalizes any order object (new or legacy) into the unified payment model:
 * - total
 * - payments (each entry has amount, date, method, squarePaymentId, type: "deposit" | "balance" | "other", note?)
 * - amountPaid (worked out from payments list)
 * - balanceDue (worked out from total - amountPaid)
 * - paymentStatus: "unpaid" | "deposit_paid" | "paid_in_full"
 *
 * Legacy fields (depositAmount, depositPaid, amountPaid, remainingBalance, status "Deposit Paid" / "Deposit_Paid")
 * are read when `payments` is missing or empty, and are NEVER deleted from the order.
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
  if (Array.isArray(order.payments) && order.payments.length > 0) {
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
        return {
          id: p?.id || `pay_${idx + 1}`,
          amount: amt,
          date: String(p?.date || fallbackDate),
          method: String(p?.method || 'square'),
          squarePaymentId: p?.squarePaymentId ? String(p.squarePaymentId) : null,
          type,
          ...(p?.note ? { note: String(p.note) } : {}),
        };
      })
      .filter((p: OrderPaymentEntry) => p.amount > 0);
  } else {
    // Legacy order compatibility: inspect depositPaid, amountPaid, depositAmount, remainingBalance, and status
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
      const entryType: OrderPaymentType =
        resolvedTotal > 0 && legacyPaidAmount < resolvedTotal ? 'deposit' : 'deposit';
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

  // 3. Compute amountPaid and balanceDue strictly from the payments list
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

  // Deposit amount for display ("Deposit $X · Balance due $Y")
  const depositEntriesSum = roundCurrency(
    payments
      .filter((p) => p.type === 'deposit')
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
  );
  const depositDisplayAmount = depositEntriesSum > 0 ? depositEntriesSum : amountPaid;

  return {
    total,
    payments,
    amountPaid,
    balanceDue,
    paymentStatus,
    depositDisplayAmount,
  };
}

/**
 * Returns an order object enriched with the unified payment fields while preserving
 * all legacy fields intact.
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
    // Keep legacy fields synchronized for old readers without deleting any field
    totalPrice: order.totalPrice ?? normalized.total,
    totalAmount: order.totalAmount ?? normalized.total,
    customPrice: order.customPrice ?? normalized.total,
    depositAmount:
      order.depositAmount !== undefined ? order.depositAmount : normalized.depositDisplayAmount,
    depositPaid: normalized.amountPaid > 0,
    remainingBalance: normalized.balanceDue,
    depositDisplayAmount: normalized.depositDisplayAmount,
  };
}
