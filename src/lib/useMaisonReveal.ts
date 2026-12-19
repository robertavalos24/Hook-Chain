import { useEffect } from 'react';

const REVEAL_SELECTOR = '.mx-reveal:not(.is-in), .mx-mask:not(.is-in), .mx-fade:not(.is-in)';

/**
 * Site-wide scroll reveals for the public pages.
 * Adds `is-in` to `.mx-mask` (masked headline), `.mx-fade` and `.mx-reveal` elements the first
 * time they come into view. A MutationObserver picks up elements that render later
 * (route changes, catalog loaded), so pages don't need to call anything themselves.
 * The CSS shows everything immediately for reduced-motion visitors.
 */
export function useMaisonReveal(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const reveal = (el: Element) => el.classList.add('is-in');

    if (!('IntersectionObserver' in window)) {
      const showAll = () => document.querySelectorAll(REVEAL_SELECTOR).forEach(reveal);
      showAll();
      const mo = new MutationObserver(showAll);
      mo.observe(document.body, { childList: true, subtree: true });
      return () => mo.disconnect();
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            reveal(entry.target);
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.12 }
    );
    const watched = new WeakSet<Element>();
    const scan = () => {
      document.querySelectorAll(REVEAL_SELECTOR).forEach((el) => {
        if (watched.has(el)) return;
        watched.add(el);
        io.observe(el);
      });
    };
    scan();
    let queued = 0;
    const mo = new MutationObserver(() => {
      if (queued) return;
      queued = requestAnimationFrame(() => {
        queued = 0;
        scan();
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      io.disconnect();
      if (queued) cancelAnimationFrame(queued);
    };
  }, [enabled]);
}
