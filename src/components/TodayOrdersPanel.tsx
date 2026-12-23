import React from 'react';
import { customerLabel } from '../lib/customerName';
import { latestOrders, orderStatusLabel, todayPipeline } from '../lib/orderRows';
import { boardBagName, boardPrice } from '../lib/productionBoard';

const LINK = 'min-h-[44px] inline-flex items-center text-xs text-[#7A5D33] hover:underline cursor-pointer';

// Today's view of the orders. The work itself is done on the Orders page and the Production board.

/** How many orders are at each step, counted the way the Production board counts them. */
export function OrdersInProgress({ orders, onOpenBoard }: { orders: any[]; onOpenBoard: () => void }) {
  const pipeline = todayPipeline(orders);
  return (
    <section aria-labelledby="today-pipeline-heading" data-testid="today-pipeline" className="bg-white rounded-2xl border border-stone-200/70 overflow-hidden">
      <div className="px-5 sm:px-6 pt-2 flex items-center justify-between gap-3">
        <h2 id="today-pipeline-heading" className="font-serif font-bold text-base text-[#1C1917]">
          Orders in progress
        </h2>
        <button type="button" data-testid="today-open-board" onClick={onOpenBoard} className={LINK}>
          Production board
        </button>
      </div>
      <div className="grid grid-cols-3 divide-x divide-stone-100 border-t border-stone-100">
        {pipeline.stages.map((stage) => (
          <button
            key={stage.id}
            type="button"
            data-testid={`today-stage-${stage.id}`}
            onClick={onOpenBoard}
            className="min-h-[76px] px-3 first:pl-5 sm:px-5 sm:first:pl-6 py-3 flex flex-col items-start justify-start text-left hover:bg-stone-50 transition-colors cursor-pointer"
          >
            <span data-count={stage.count} className="block font-serif font-bold text-2xl leading-none text-[#1C1917]">
              {stage.count}
            </span>
            <span className="block mt-1.5 text-xs text-stone-600">{stage.title}</span>
            {stage.id === 'pending' && pipeline.onHold > 0 && <span className="block mt-0.5 text-[11px] text-amber-800">{pipeline.onHold} on hold</span>}
          </button>
        ))}
      </div>
    </section>
  );
}

interface LatestOrdersProps {
  orders: any[];
  /** The page's own bag name for an order (it knows older orders' recipe codes). */
  bagNameOf?: (order: any) => string;
  onOpenOrder: (order: any) => void;
  onOpenAllOrders: () => void;
}

/** The newest few orders; pressing one opens it. */
export function LatestOrders({ orders, bagNameOf, onOpenOrder, onOpenAllOrders }: LatestOrdersProps) {
  const latest = latestOrders(orders, 5);
  const nameOf = (order: any) => (bagNameOf ? bagNameOf(order) : boardBagName(order));
  return (
    <section aria-labelledby="today-latest-heading" className="bg-white rounded-2xl border border-stone-200/70 overflow-hidden">
      <div className="px-5 sm:px-6 pt-2 flex items-center justify-between gap-3">
        <h2 id="today-latest-heading" className="font-serif font-bold text-base text-[#1C1917]">
          Latest orders
        </h2>
        <button type="button" data-testid="today-all-orders" onClick={onOpenAllOrders} className={LINK}>
          All orders
        </button>
      </div>
      {latest.length === 0 ? (
        <p className="px-5 sm:px-6 py-6 border-t border-stone-100 text-sm text-stone-600">No orders yet. New ones show up here as they come in.</p>
      ) : (
        <ul data-testid="today-latest-orders" className="divide-y divide-stone-100 border-t border-stone-100">
          {latest.map((order) => {
            const id = String(order.id || order.orderId || '');
            return (
              <li key={id}>
                <button
                  type="button"
                  data-testid={`today-latest-${id}`}
                  onClick={() => onOpenOrder(order)}
                  className="w-full min-h-[44px] px-5 sm:px-6 py-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 text-left hover:bg-stone-50 transition-colors cursor-pointer"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-stone-900 truncate">{customerLabel(order)}</span>
                    <span className="block text-xs text-stone-500 truncate">{nameOf(order)}</span>
                  </span>
                  <span className="text-right">
                    <span className="block text-sm font-semibold text-stone-900">{boardPrice(order)}</span>
                    <span className="block text-xs text-stone-600 whitespace-nowrap">{orderStatusLabel(order.status)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
