import React, { useEffect, useState } from 'react';

/**
 * Phones and tablets: a slim Buy bar pinned to the bottom of a bag page while the
 * page's own Buy now button is off screen. It hides again once that button is in view.
 */
export default function PhoneBuyBar({
  name,
  price,
  onBuy,
  targetTestId = 'product-acquire-btn',
}: {
  name: string;
  price: number;
  onBuy: () => void;
  targetTestId?: string;
}) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    // Checked on scroll and resize (not with an IntersectionObserver, which misses a jump
    // straight from above the button to below it, e.g. tapping the status bar to go to the top).
    let frame = 0;
    const update = () => {
      frame = 0;
      const target = document.querySelector(`[data-testid="${targetTestId}"]`);
      if (!target) return setShow(false);
      // Show the bar only while the real button is still below the screen, not after scrolling past it.
      setShow(target.getBoundingClientRect().top > window.innerHeight);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [targetTestId]);

  return (
    <div
      data-testid="phone-buy-bar"
      aria-hidden={!show}
      className={`lg:hidden fixed inset-x-0 bottom-0 z-40 bg-[#F5F0E8]/97 backdrop-blur-md border-t border-[#1C1814]/15 px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] flex items-center gap-4 transition-transform duration-300 ${
        show ? 'translate-y-0' : 'translate-y-full pointer-events-none'
      }`}
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] text-[#1C1814]">{name}</p>
        <p className="text-[14px] tracking-[0.04em] text-[#4A4037]">${price.toFixed(2)}</p>
      </div>
      <button
        type="button"
        tabIndex={show ? 0 : -1}
        onClick={onBuy}
        className="mx-btn mx-btn--ink !min-h-[48px] !px-8 shrink-0"
      >
        Buy now
      </button>
    </div>
  );
}
