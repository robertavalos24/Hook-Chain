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

export type OrderMessageType = 'receipt' | 'review_request' | 'shipping' | 'balance_link' | 'quote' | 'other';
export type OrderMessageStatus = 'sent' | 'failed' | 'copied by admin';

export interface OrderMessageEntry {
  id: string;
  date: string;
  type: OrderMessageType;
  recipient: string;
  subject: string;
  status: OrderMessageStatus;
}

export function normalizeOrderMessages(rawMessagesOrOrder: any): OrderMessageEntry[] {
  const rawList = Array.isArray(rawMessagesOrOrder)
    ? rawMessagesOrOrder
    : Array.isArray(rawMessagesOrOrder?.messages)
    ? rawMessagesOrOrder.messages
    : null;
  if (!rawList) return [];
  return rawList
    .filter((m: any) => m && typeof m === 'object')
    .map((m: any, idx: number): OrderMessageEntry => ({
      id: String(m.id || `msg_${idx + 1}`),
      date: String(m.date || m.timestamp || new Date().toISOString()),
      type:
        m.type === 'receipt' ||
        m.type === 'review_request' ||
        m.type === 'shipping' ||
        m.type === 'balance_link' ||
        m.type === 'quote'
          ? m.type
          : 'other',
      recipient: String(m.recipient || m.to || ''),
      subject: String(m.subject || ''),
      status:
        m.status === 'failed' || m.status === 'copied by admin'
          ? m.status
          : 'sent',
    }));
}

export interface NormalizedOrderPayments {
  total: number;
  payments: OrderPaymentEntry[];
  amountPaid: number;
  balanceDue: number;
  overpaidAmount: number;
  paymentStatus: OrderPaymentStatus;
  depositDisplayAmount: number;
  depositOwed: number;
  estimatedPrice: number | null;
  finalPriceReason: string;
  balanceLinkOutdated: boolean;
  dueDate: string;
  estimatedHours: number | null;
  actualHours: number | null;
  hourlyRate: number | null;
  laborCost: number | null;
  actualMaterialsCost: number | null;
  activityLog: OrderActivityLogEntry[];
  messages: OrderMessageEntry[];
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
 * - overpaidAmount (worked out from amountPaid - total when amountPaid > total)
 * - paymentStatus: "unpaid" | "deposit_paid" | "paid_in_full"
 *
 * When an order has legacy deposit fields (depositAmount, depositPaid, remainingBalance) and no payments list,
 * they are automatically moved into the payments list as a payment with type: "deposit" and note: "migrated".
 */
export function normalizeOrderPayments(order: any): NormalizedOrderPayments {
  if (!order || typeof order !== 'object') {
    return {
      total: 0,
      payments: [],
      amountPaid: 0,
      balanceDue: 0,
      overpaidAmount: 0,
      paymentStatus: 'unpaid',
      depositDisplayAmount: 0,
      depositOwed: 0,
      estimatedPrice: null,
      finalPriceReason: '',
      balanceLinkOutdated: false,
      dueDate: '',
      estimatedHours: null,
      actualHours: null,
      hourlyRate: null,
      laborCost: null,
      actualMaterialsCost: null,
      activityLog: [],
      messages: [],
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

  // 2. Normalize existing payments list if present, otherwise migrate from legacy fields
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
  } else if (
    !Array.isArray(order.payments) ||
    order.depositPaid === true ||
    (typeof order.depositPaid === 'number' && order.depositPaid > 0) ||
    (typeof order.depositAmount === 'number' && order.depositAmount > 0 && order.depositPaid !== false)
  ) {
    // Legacy order migration:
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

    if (typeof order.depositPaid === 'number' && Number.isFinite(order.depositPaid) && order.depositPaid > 0) {
      legacyPaidAmount = roundCurrency(order.depositPaid);
    } else if (typeof order.depositAmount === 'number' && Number.isFinite(order.depositAmount) && order.depositAmount > 0) {
      // Treat depositAmount as paid if depositPaid === true or (depositPaid !== false and status isn't explicitly unpaid)
      if (order.depositPaid === true || (order.depositPaid !== false && rawStatus !== 'unpaid')) {
        legacyPaidAmount = roundCurrency(order.depositAmount);
      }
    } else if (typeof order.amountPaid === 'number' && Number.isFinite(order.amountPaid) && order.amountPaid > 0) {
      legacyPaidAmount = roundCurrency(order.amountPaid);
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
      payments = [
        {
          id: 'legacy_payment_1',
          amount: legacyPaidAmount,
          date: String(fallbackDate),
          method: inferredMethod,
          squarePaymentId: sqId ? String(sqId) : null,
          type: 'deposit',
          note: 'migrated',
        },
      ];
    }
  }

  // 3. Compute amountPaid, balanceDue, and overpaidAmount strictly from the payments list every time
  const amountPaid = roundCurrency(
    payments.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0)
  );
  const total = resolvedTotal > 0 ? resolvedTotal : amountPaid;
  const balanceDue = Math.max(0, roundCurrency(total - amountPaid));
  const overpaidAmount = Math.max(0, roundCurrency(amountPaid - total));

  // 4. Determine canonical paymentStatus
  let paymentStatus: OrderPaymentStatus = 'unpaid';
  if (total > 0 && balanceDue <= 0.009 && amountPaid > 0) {
    paymentStatus = 'paid_in_full';
  } else if (amountPaid > 0) {
    paymentStatus = 'deposit_paid';
  } else {
    paymentStatus = 'unpaid';
  }

  const depositDisplayAmount = amountPaid;

  // Deposit owed for unpaid orders
  const rawDepositOwed = Number(
    order.depositOwed ?? (!Array.isArray(order.payments) ? order.depositAmount : 0) ?? 0
  );
  const depositOwed =
    amountPaid === 0 && Number.isFinite(rawDepositOwed) && rawDepositOwed > 0
      ? roundCurrency(rawDepositOwed)
      : balanceDue;

  // 5. Estimate vs Final Price tracking
  const rawEstimated =
    order.estimatedPrice ??
    order.initialEstimate ??
    (order.quoteId && order.itemizedBreakdown?.finalTotal !== undefined
      ? order.itemizedBreakdown.finalTotal
      : order.itemizedBreakdown?.calculatedSubtotal);
  const parsedEstimated =
    rawEstimated !== undefined &&
    rawEstimated !== null &&
    String(rawEstimated).trim() !== '' &&
    Number.isFinite(Number(rawEstimated)) &&
    Number(rawEstimated) > 0
      ? roundCurrency(Number(rawEstimated))
      : null;
  const estimatedPrice = parsedEstimated;
  const finalPriceReason = String(
    order.finalPriceReason ?? order.overrideReason ?? order.itemizedBreakdown?.overrideReason ?? ''
  ).trim();

  // 6. Outdated balance link tracking
  const hasExistingBalanceLink = Boolean(
    String(order.balancePaymentLinkUrl || order.depositPaymentLinkUrl || '').trim()
  );
  const linkRecordedAmount =
    order.balanceLinkAmount !== undefined &&
    order.balanceLinkAmount !== null &&
    Number.isFinite(Number(order.balanceLinkAmount))
      ? roundCurrency(Number(order.balanceLinkAmount))
      : null;
  const balanceLinkOutdated = Boolean(
    order.balanceLinkOutdated ||
      (hasExistingBalanceLink &&
        linkRecordedAmount !== null &&
        Math.abs(linkRecordedAmount - balanceDue) > 0.009 &&
        balanceDue > 0)
  );

  // 7. Due date, Labor time & Materials cost fields
  const dueDate = String(order.dueDate || order.targetCompletionDate || '').trim();
  const rawEstHours = order.estimatedHours ?? order.itemizedBreakdown?.estimatedHours ?? null;
  const estimatedHours =
    rawEstHours !== null &&
    rawEstHours !== undefined &&
    String(rawEstHours).trim() !== '' &&
    Number.isFinite(Number(rawEstHours))
      ? Math.max(0, Math.round(Number(rawEstHours) * 100) / 100)
      : null;
  const rawActHours = order.actualHours ?? null;
  const actualHours =
    rawActHours !== null &&
    rawActHours !== undefined &&
    String(rawActHours).trim() !== '' &&
    Number.isFinite(Number(rawActHours))
      ? Math.max(0, Math.round(Number(rawActHours) * 100) / 100)
      : null;
  const rawHourlyRate = order.hourlyRate ?? order.itemizedBreakdown?.hourlyRate ?? null;
  const hourlyRate =
    rawHourlyRate !== null &&
    rawHourlyRate !== undefined &&
    String(rawHourlyRate).trim() !== '' &&
    Number.isFinite(Number(rawHourlyRate))
      ? roundCurrency(Number(rawHourlyRate))
      : null;
  const rawLaborCost = order.laborCost ?? order.itemizedBreakdown?.laborCost ?? null;
  const laborCost =
    rawLaborCost !== null &&
    rawLaborCost !== undefined &&
    String(rawLaborCost).trim() !== '' &&
    Number.isFinite(Number(rawLaborCost))
      ? roundCurrency(Number(rawLaborCost))
      : null;
  const rawMatCost = order.actualMaterialsCost ?? order.materialsCost ?? null;
  const actualMaterialsCost =
    rawMatCost !== null &&
    rawMatCost !== undefined &&
    String(rawMatCost).trim() !== '' &&
    Number.isFinite(Number(rawMatCost)) &&
    Number(rawMatCost) >= 0
      ? roundCurrency(Number(rawMatCost))
      : null;

  const activityLog = normalizeOrderActivityLog(order.activityLog);
  const messages = normalizeOrderMessages(order.messages);

  return {
    total,
    payments,
    amountPaid,
    balanceDue,
    overpaidAmount,
    paymentStatus,
    depositDisplayAmount,
    depositOwed,
    estimatedPrice,
    finalPriceReason,
    balanceLinkOutdated,
    dueDate,
    estimatedHours,
    actualHours,
    hourlyRate,
    laborCost,
    actualMaterialsCost,
    activityLog,
    messages,
  };
}

export type ShippingCarrier = 'USPS' | 'UPS' | 'FedEx' | 'Other';

export const SHIPPING_CARRIERS: ShippingCarrier[] = ['USPS', 'UPS', 'FedEx', 'Other'];

export function normalizeShippingCarrier(raw?: string | null): ShippingCarrier {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'ups') return 'UPS';
  if (val === 'fedex' || val === 'fed ex') return 'FedEx';
  if (val === 'other') return 'Other';
  return 'USPS';
}

export function getCarrierTrackingUrl(carrier?: string | null, trackingNumber?: string | null): string {
  const cleanTracking = String(trackingNumber || '').trim();
  if (!cleanTracking) return '';
  if (/^https?:\/\//i.test(cleanTracking)) {
    return cleanTracking;
  }
  const normalizedCarrier = normalizeShippingCarrier(carrier);
  const encoded = encodeURIComponent(cleanTracking);
  switch (normalizedCarrier) {
    case 'USPS':
      return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${encoded}`;
    case 'UPS':
      return `https://www.ups.com/track?tracknum=${encoded}`;
    case 'FedEx':
      return `https://www.fedex.com/fedextrack/?trknbr=${encoded}`;
    case 'Other':
    default:
      return `https://www.google.com/search?q=${encodeURIComponent(`${cleanTracking} package tracking`)}`;
  }
}

export function isPickupOrder(order: any): boolean {
  if (!order || typeof order !== 'object') return false;
  const method = String(
    order.deliveryMethod || order.fulfillmentMethod || order.shippingMethod || ''
  )
    .trim()
    .toLowerCase();
  if (method === 'pickup' || method.includes('pickup') || method.includes('pick up') || method.includes('studio pickup')) {
    return true;
  }
  const addr = String(order.shippingAddress || '').trim().toLowerCase();
  if (addr.includes('dallas studio pickup') || addr === 'studio pickup' || addr === 'local pickup') {
    return true;
  }
  return false;
}

/**
 * Returns an order object enriched with the unified payment fields and migrates away old
 * deposit fields (depositAmount, depositPaid, remainingBalance) into the payments list.
 */
export function applyOrderPaymentFields<T extends Record<string, any>>(order: T): T & NormalizedOrderPayments {
  const normalized = normalizeOrderPayments(order);
  const cleanTracking = String(order?.trackingNumber || '').trim();
  const cleanCarrier = cleanTracking || order?.carrier ? normalizeShippingCarrier(order?.carrier) : '';
  const result: Record<string, any> = {
    ...order,
    total: normalized.total,
    payments: normalized.payments,
    amountPaid: normalized.amountPaid,
    balanceDue: normalized.balanceDue,
    overpaidAmount: normalized.overpaidAmount,
    paymentStatus: normalized.paymentStatus,
    activityLog: normalized.activityLog,
    messages: normalized.messages,
    totalPrice: normalized.total,
    totalAmount: normalized.total,
    customPrice: normalized.total,
    depositOwed: normalized.depositOwed,
    depositDisplayAmount: normalized.depositDisplayAmount,
    estimatedPrice: normalized.estimatedPrice,
    finalPriceReason: normalized.finalPriceReason,
    balanceLinkOutdated: normalized.balanceLinkOutdated,
    dueDate: normalized.dueDate,
    estimatedHours: normalized.estimatedHours,
    actualHours: normalized.actualHours,
    hourlyRate: normalized.hourlyRate,
    laborCost: normalized.laborCost,
    actualMaterialsCost: normalized.actualMaterialsCost,
    ...(cleanCarrier ? { carrier: cleanCarrier } : {}),
    ...(cleanTracking ? { trackingNumber: cleanTracking } : {}),
  };
  delete result.depositAmount;
  delete result.depositPaid;
  delete result.remainingBalance;
  return result as T & NormalizedOrderPayments;
}

/** "card_in_person" is a code, not words. */
export function paymentMethodInWords(method: unknown): string {
  const words = String(method || 'other').replace(/_+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** What a payment was for. A single payment that settles the order is simply the full payment. */
export function paymentPurpose(order: any, payment: Pick<OrderPaymentEntry, 'type'>): string {
  const { payments, paymentStatus } = normalizeOrderPayments(order);
  return payments.length === 1 && paymentStatus === 'paid_in_full' ? 'full payment' : String(payment?.type || 'other');
}

/** "Zelle, balance": how it was paid, and what for when that says something. */
export function paymentInWords(order: any, payment: Pick<OrderPaymentEntry, 'type' | 'method'>): string {
  const purpose = paymentPurpose(order, payment);
  const method = paymentMethodInWords(payment?.method);
  return purpose === 'deposit' || purpose === 'balance' ? `${method}, ${purpose}` : method;
}

/** A payment's note. "migrated" only marks one that was carried over from an order's older fields. */
export function paymentNote(payment: { note?: unknown }): string {
  const note = String(payment?.note || '').trim();
  return note === 'migrated' ? '' : note;
}
