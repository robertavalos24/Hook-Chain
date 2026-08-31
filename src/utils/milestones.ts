import { Order, OrderMilestone, OrderStatus } from '../types';

export interface MilestoneStageDef {
  id: string;
  name: string;
  shortLabel: string;
  description: string;
  iconName: 'Sparkles' | 'Layers' | 'Scissors' | 'ShieldCheck' | 'Box' | 'Truck' | 'CheckCircle2';
  targetStatus: OrderStatus;
}

export const CRAFTING_MILESTONE_DEFS: MilestoneStageDef[] = [
  {
    id: 'placed',
    name: 'Order Received & Confirmed',
    shortLabel: 'Received',
    description: 'Custom order request logged and placed into production schedule.',
    iconName: 'Sparkles',
    targetStatus: 'Placed'
  },
  {
    id: 'materials_prepped',
    name: 'Yarn & Materials Sourced',
    shortLabel: 'Materials',
    description: 'Selected yarn skeins, custom hardware, chains, and lining reserved.',
    iconName: 'Layers',
    targetStatus: 'Placed'
  },
  {
    id: 'crocheting_body',
    name: 'Crocheting Main Body',
    shortLabel: 'Crocheting',
    description: 'Artisan hand-crocheting base structure, walls, and stitch patterns.',
    iconName: 'Scissors',
    targetStatus: 'Crocheting'
  },
  {
    id: 'hardware_assembly',
    name: 'Hardware & Lining Assembled',
    shortLabel: 'Assembly',
    description: 'Securing top handles, chains, magnetic clasps, and interior lining.',
    iconName: 'ShieldCheck',
    targetStatus: 'Crocheting'
  },
  {
    id: 'quality_packaging',
    name: 'Quality Check & Packaging',
    shortLabel: 'Packaging',
    description: 'Thorough stitch tension inspection, steaming, dust bag, and thank-you card.',
    iconName: 'Box',
    targetStatus: 'Completed'
  },
  {
    id: 'shipped_delivered',
    name: 'Shipped / Staged for Pickup',
    shortLabel: 'Delivered',
    description: 'Carrier label generated or ready for local customer pickup.',
    iconName: 'Truck',
    targetStatus: 'Paid & Complete'
  }
];

export const STUDIO_MILESTONE_NUMBERS = [1, 5, 10, 25, 50, 75, 100, 150, 200, 250, 500, 750, 1000];

export interface StudioMilestoneInfo {
  milestoneNumber: number;
  orderNumber: number;
  title: string;
  badge: string;
  iconEmoji: string;
  description: string;
  award: string;
}

/**
 * Returns sorted orders chronologically (oldest first)
 */
export function getChronologicalOrders(orders: Order[]): Order[] {
  return [...orders].sort((a, b) => {
    const aTime = new Date(a.date).getTime() || 0;
    const bTime = new Date(b.date).getTime() || 0;
    if (aTime !== bTime) return aTime - bTime;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Checks if a given order corresponds to a Studio Lifetime Milestone
 */
export function getStudioOrderMilestone(orderId: string, orders: Order[]): StudioMilestoneInfo | null {
  const sorted = getChronologicalOrders(orders);
  const index = sorted.findIndex(o => o.id === orderId);
  if (index === -1) return null;

  const orderNumber = index + 1;

  if (STUDIO_MILESTONE_NUMBERS.includes(orderNumber)) {
    let title = `${orderNumber}th Studio Order`;
    let iconEmoji = '🎉';
    let award = 'Studio Milestone';
    let description = `Celebrating the ${orderNumber}th handcrafted order placed with the studio!`;

    if (orderNumber === 1) {
      title = '1st Studio Order';
      iconEmoji = '🏆';
      award = 'Genesis Order';
      description = 'The very first order that launched the studio journey!';
    } else if (orderNumber === 5) {
      title = '5th Studio Order';
      iconEmoji = '⭐';
      award = 'High Five Club';
      description = '5 beautiful handmade pieces crafted with care.';
    } else if (orderNumber === 10) {
      title = '10th Studio Order';
      iconEmoji = '🔥';
      award = 'Double Digits';
      description = 'First 10 creations completed!';
    } else if (orderNumber === 25) {
      title = '25th Studio Order';
      iconEmoji = '💎';
      award = 'Silver Milestone';
      description = 'A quarter-century of custom handmade bags!';
    } else if (orderNumber === 50) {
      title = '50th Studio Order';
      iconEmoji = '🚀';
      award = 'Gold Milestone';
      description = 'Half a century of handmade artisanal bags delivered!';
    } else if (orderNumber === 100) {
      title = '100th Studio Order';
      iconEmoji = '👑';
      award = 'Century Champion';
      description = '100 unique bags handcrafted!';
    } else if (orderNumber >= 250) {
      title = `${orderNumber}th Studio Order`;
      iconEmoji = '🌟';
      award = 'Artisan Legend';
      description = `An incredible milestone of ${orderNumber} orders!`;
    }

    return {
      milestoneNumber: orderNumber,
      orderNumber,
      title,
      badge: `${iconEmoji} Milestone #${orderNumber}`,
      iconEmoji,
      description,
      award
    };
  }

  return null;
}

/**
 * Returns next studio milestone progress stats
 */
export function getNextStudioMilestoneStats(orders: Order[]) {
  const currentCount = orders.length;
  const sortedMilestones = [...STUDIO_MILESTONE_NUMBERS].sort((a, b) => a - b);
  
  const nextMilestone = sortedMilestones.find(m => m > currentCount) || (Math.ceil((currentCount + 1) / 100) * 100);
  const prevMilestone = [...sortedMilestones].reverse().find(m => m <= currentCount) || 0;

  const range = nextMilestone - prevMilestone;
  const progressInRange = currentCount - prevMilestone;
  const progressPercent = Math.min(100, Math.max(0, Math.round((progressInRange / (range || 1)) * 100)));
  const ordersRemaining = Math.max(0, nextMilestone - currentCount);

  // Collect all achieved milestone orders
  const chronological = getChronologicalOrders(orders);
  const achievedMilestones: { order: Order; info: StudioMilestoneInfo }[] = [];

  chronological.forEach((order, idx) => {
    const orderNum = idx + 1;
    if (STUDIO_MILESTONE_NUMBERS.includes(orderNum)) {
      const info = getStudioOrderMilestone(order.id, orders);
      if (info) {
        achievedMilestones.push({ order, info });
      }
    }
  });

  return {
    currentCount,
    nextMilestone,
    prevMilestone,
    ordersRemaining,
    progressPercent,
    achievedCount: achievedMilestones.length,
    achievedMilestones: achievedMilestones.reverse() // Most recent first
  };
}

/**
 * Returns customer milestone loyalty stats (e.g. 1st order vs repeat customer)
 */
export function getCustomerOrderMilestone(order: Order, orders: Order[]): {
  orderCountForCustomer: number;
  isFirstOrder: boolean;
  badge: string;
  label: string;
} {
  const customerName = (order.customerName || '').trim().toLowerCase();
  const customerEmail = (order.customerEmail || order.customerContact || '').trim().toLowerCase();

  const customerOrders = orders.filter(o => {
    const nameMatch = customerName && (o.customerName || '').trim().toLowerCase() === customerName;
    const emailMatch = customerEmail && (o.customerEmail || o.customerContact || '').trim().toLowerCase() === customerEmail;
    return nameMatch || emailMatch;
  });

  const sortedCustomerOrders = getChronologicalOrders(customerOrders);
  const orderIndex = sortedCustomerOrders.findIndex(o => o.id === order.id);
  const count = orderIndex !== -1 ? orderIndex + 1 : 1;

  if (count === 1) {
    return {
      orderCountForCustomer: count,
      isFirstOrder: true,
      badge: '🌟 1st Order',
      label: 'New Customer'
    };
  } else if (count === 2) {
    return {
      orderCountForCustomer: count,
      isFirstOrder: false,
      badge: '💖 2nd Order',
      label: 'Returning Customer'
    };
  } else if (count === 3) {
    return {
      orderCountForCustomer: count,
      isFirstOrder: false,
      badge: '✨ 3rd Order',
      label: 'Loyal Collector'
    };
  } else if (count >= 5) {
    return {
      orderCountForCustomer: count,
      isFirstOrder: false,
      badge: `👑 ${count}th Order`,
      label: 'VIP Patron'
    };
  } else {
    return {
      orderCountForCustomer: count,
      isFirstOrder: false,
      badge: `⭐ ${count}th Order`,
      label: 'Repeat Customer'
    };
  }
}

/**
 * Returns default or saved crafting milestones for an order
 */
export function getOrderMilestones(order: Order): OrderMilestone[] {
  if (Array.isArray(order.milestones) && order.milestones.length > 0) {
    return CRAFTING_MILESTONE_DEFS.map(def => {
      const existing = order.milestones!.find(m => m.id === def.id);
      if (existing) {
        return existing;
      }
      return {
        id: def.id,
        name: def.name,
        completed: isMilestoneDefaultCompleted(def.id, order.status),
        completedAt: isMilestoneDefaultCompleted(def.id, order.status) ? order.date : undefined
      };
    });
  }

  // Generate standard milestones based on order status
  return CRAFTING_MILESTONE_DEFS.map(def => ({
    id: def.id,
    name: def.name,
    completed: isMilestoneDefaultCompleted(def.id, order.status),
    completedAt: isMilestoneDefaultCompleted(def.id, order.status) ? order.date : undefined
  }));
}

function isMilestoneDefaultCompleted(milestoneId: string, status: OrderStatus): boolean {
  if (status === 'Paid & Complete' || status === 'Unpaid & Complete' || status === 'Unpaid Complete' || status === 'Completed') {
    return true;
  }
  if (status === 'Crocheting') {
    return ['placed', 'materials_prepped', 'crocheting_body'].includes(milestoneId);
  }
  // Placed status
  return milestoneId === 'placed';
}

/**
 * Toggles a milestone on an order and recalculates proper status
 */
export function toggleMilestoneOnOrder(
  order: Order, 
  milestoneId: string, 
  completedState?: boolean, 
  note?: string
): Order {
  const currentMilestones = getOrderMilestones(order);
  const nowIso = new Date().toISOString();

  const updatedMilestones = currentMilestones.map(m => {
    if (m.id === milestoneId) {
      const isCompleted = completedState !== undefined ? completedState : !m.completed;
      return {
        ...m,
        completed: isCompleted,
        completedAt: isCompleted ? (m.completedAt || nowIso) : undefined,
        note: note !== undefined ? note : m.note
      };
    }
    return m;
  });

  // Calculate new derived order status based on milestone progression
  const allCompleted = updatedMilestones.every(m => m.completed);
  const crochetingCompleted = updatedMilestones.find(m => m.id === 'crocheting_body')?.completed;
  const packagingCompleted = updatedMilestones.find(m => m.id === 'quality_packaging')?.completed;

  let newStatus: OrderStatus = order.status;

  if (allCompleted) {
    newStatus = order.status === 'Unpaid & Complete' || order.status === 'Unpaid Complete'
      ? 'Unpaid & Complete'
      : 'Paid & Complete';
  } else if (packagingCompleted) {
    newStatus = 'Completed';
  } else if (crochetingCompleted) {
    newStatus = 'Crocheting';
  } else {
    // If crocheting is unchecked and packaging is unchecked
    const onlyPlaced = updatedMilestones.filter(m => m.completed).length <= 2;
    if (onlyPlaced && order.status === 'Crocheting') {
      newStatus = 'Placed';
    }
  }

  return {
    ...order,
    status: newStatus,
    milestones: updatedMilestones
  };
}

/**
 * Generates direct tracking URL for carrier tracking numbers
 */
export function getCarrierTrackingUrl(carrier?: string, trackingNumber?: string): string | null {
  if (!trackingNumber || !trackingNumber.trim()) return null;
  const cleanTrack = trackingNumber.trim().replace(/\s+/g, '');
  const c = (carrier || '').toLowerCase();

  if (c.includes('usps')) {
    return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${cleanTrack}`;
  }
  if (c.includes('ups')) {
    return `https://www.ups.com/track?tracknum=${cleanTrack}`;
  }
  if (c.includes('fedex')) {
    return `https://www.fedex.com/fedextrack/?trknbr=${cleanTrack}`;
  }
  if (c.includes('dhl')) {
    return `https://www.dhl.com/en/express/tracking.html?AWB=${cleanTrack}`;
  }
  
  // Generic Google Search tracking fallback
  return `https://www.google.com/search?q=${encodeURIComponent(`${carrier ? carrier + ' ' : ''}tracking ${cleanTrack}`)}`;
}
