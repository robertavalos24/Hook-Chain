import React from 'react';
import MoreMenu, { type MoreMenuItem } from './MoreMenu';
import { orderMenuEntries, type OrderMenuAction } from '../lib/orderRows';

interface Props {
  order: any;
  /** The page's own test for a donated bag, which gets a shorter menu. */
  donation?: boolean;
  /** True while the order's tracking box is open, so the menu does not offer it again. */
  trackingOpen?: boolean;
  /** Read out by screen readers: "More for order 12". */
  label: string;
  testId: string;
  direction?: 'up' | 'down';
  onAction: (action: OrderMenuAction, order: any) => void;
}

/** The "…" menu on an order: everything that is not its next step. */
export default function OrderRowMenu({ order, donation, trackingOpen, label, testId, direction = 'down', onAction }: Props) {
  const id = String(order?.id || order?.orderId || '');
  const items: MoreMenuItem[] = orderMenuEntries(order, { donation, trackingOpen }).map((entry) => ({
    label: entry.label,
    group: entry.group,
    href: entry.href,
    danger: entry.group === 'danger',
    testId: `order-menu-${entry.action}-${id}`,
    onSelect: entry.href ? undefined : () => onAction(entry.action, order)
  }));
  return <MoreMenu items={items} label={label} testId={testId} direction={direction} />;
}
