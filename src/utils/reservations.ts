import { Order, Material } from '../types';

export const RESERVATION_HOLD_HOURS = 48;

/**
 * Calculates a future ISO timestamp for a reservation hold (default: 48 hours from now).
 */
export function createReservationExpiry(hours: number = RESERVATION_HOLD_HOURS): string {
  const now = new Date();
  const future = new Date(now.getTime() + hours * 60 * 60 * 1000);
  return future.toISOString();
}

export interface ReservationDetails {
  isReservation: boolean;
  isActive: boolean;
  isExpired: boolean;
  isFulfilled: boolean;
  isCancelled: boolean;
  expiresAt: Date | null;
  remainingMs: number;
  remainingHours: number;
  remainingMinutes: number;
  formattedRemaining: string;
  formattedExpiryDate: string;
  badgeColorClass: string;
  statusLabel: string;
}

/**
 * Evaluates the live reservation status and remaining hold time for an order.
 */
export function getReservationStatus(order?: Partial<Order> & { reservationExpiry?: string } | null): ReservationDetails {
  const isRes = Boolean(
    order && (
      order.isReservation || 
      order.reservationExpiresAt || 
      order.reservationExpiry || 
      order.reservationStatus || 
      (typeof order.notes === 'string' && order.notes.toLowerCase().includes('48-hour hold'))
    )
  );

  if (!order || !isRes) {
    return {
      isReservation: false,
      isActive: false,
      isExpired: false,
      isFulfilled: false,
      isCancelled: false,
      expiresAt: null,
      remainingMs: 0,
      remainingHours: 0,
      remainingMinutes: 0,
      formattedRemaining: '',
      formattedExpiryDate: '',
      badgeColorClass: '',
      statusLabel: 'Standard Order'
    };
  }

  const isFulfilled = order.status === 'Paid & Complete' || order.status === 'Completed' || order.reservationStatus === 'fulfilled';
  const isCancelled = order.reservationStatus === 'cancelled';

  let rawExpiry = order.reservationExpiresAt || (order as any).reservationExpiry;
  if (!rawExpiry) {
    // If no expiration date stored, compute standard 48h from order date
    const orderDate = order.date ? new Date(order.date).getTime() : Date.now();
    const fallbackExpiry = new Date(orderDate + RESERVATION_HOLD_HOURS * 60 * 60 * 1000);
    rawExpiry = fallbackExpiry.toISOString();
  }

  const expiryDate = new Date(rawExpiry);
  const now = new Date();
  const diffMs = expiryDate.getTime() - now.getTime();
  const isExpired = !isFulfilled && !isCancelled && diffMs <= 0;
  const isActive = !isFulfilled && !isCancelled && diffMs > 0;

  const totalMinutes = Math.max(0, Math.floor(diffMs / (1000 * 60)));
  const remainingHours = Math.floor(totalMinutes / 60);
  const remainingMinutes = totalMinutes % 60;

  let formattedRemaining = '';
  if (isFulfilled) {
    formattedRemaining = 'Fulfilled / Purchased';
  } else if (isCancelled) {
    formattedRemaining = 'Reservation Cancelled';
  } else if (isExpired) {
    const expiredHoursAgo = Math.abs(Math.floor(diffMs / (1000 * 60 * 60)));
    formattedRemaining = expiredHoursAgo > 0 ? `Expired ${expiredHoursAgo}h ago` : 'Expired just now';
  } else {
    if (remainingHours > 0) {
      formattedRemaining = `${remainingHours}h ${remainingMinutes}m left`;
    } else {
      formattedRemaining = `${remainingMinutes}m left`;
    }
  }

  const formattedExpiryDate = expiryDate.toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });

  let badgeColorClass = 'bg-amber-100 text-amber-900 border-amber-300';
  let statusLabel = '48h Hold (Active)';

  if (isFulfilled) {
    badgeColorClass = 'bg-emerald-100 text-emerald-900 border-emerald-300';
    statusLabel = 'Hold Fulfilled';
  } else if (isCancelled) {
    badgeColorClass = 'bg-stone-100 text-stone-600 border-stone-300';
    statusLabel = 'Hold Released';
  } else if (isExpired) {
    badgeColorClass = 'bg-rose-100 text-rose-900 border-rose-300';
    statusLabel = 'Hold Expired';
  } else if (remainingHours <= 6) {
    badgeColorClass = 'bg-orange-100 text-orange-950 border-orange-400 animate-pulse';
    statusLabel = `Expiring Soon (${formattedRemaining})`;
  }

  return {
    isReservation: true,
    isActive,
    isExpired,
    isFulfilled,
    isCancelled,
    expiresAt: expiryDate,
    remainingMs: diffMs,
    remainingHours,
    remainingMinutes,
    formattedRemaining,
    formattedExpiryDate,
    badgeColorClass,
    statusLabel
  };
}

/**
 * Checks if a specific ready-made bag currently has any active 48-hour hold reservations.
 */
export function findActiveReservationForBag(bagId: string, orders: Order[]): { order: Order; details: ReservationDetails } | null {
  for (const order of orders) {
    if (order.recipeId === bagId && order.isReservation) {
      const details = getReservationStatus(order);
      if (details.isActive) {
        return { order, details };
      }
    }
  }
  return null;
}

/**
 * Returns all orders that are currently active 48-hour reservations.
 */
export function getActiveReservations(orders: Order[]): Order[] {
  return orders.filter(o => o.isReservation && getReservationStatus(o).isActive);
}
