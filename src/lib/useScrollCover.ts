import { useEffect, useRef } from 'react';

/**
 * The full-screen opening photo on the home page and the leather page (see .mx-cover in index.css).
 * It zooms out and fades as the visitor scrolls, while the rest of the page rises into view.
 * Progress 0 → 1 over the first screen of scroll.
 */
export function useScrollCover() {
  const coverRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = coverRef.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.style.setProperty('--p', '0');
      return;
    }
    // Where the browser can tie the animation to scroll itself (CSS scroll timelines), it runs off the
    // main thread and stays perfectly in step with the page; we only flip two flags here.
    // Elsewhere we drive --p, easing it toward the scroll position so wheel steps glide instead of jump.
    const compositor = typeof CSS !== 'undefined' && CSS.supports?.('animation-timeline: scroll()');
    let frame = 0;
    let current = Math.min(1, Math.max(0, window.scrollY / (window.innerHeight || 1)));
    const update = () => {
      frame = 0;
      const target = Math.min(1, Math.max(0, window.scrollY / (window.innerHeight || 1)));
      el.toggleAttribute('data-gone', target >= 0.999);
      el.toggleAttribute('data-passive', target > 0.35);
      if (compositor) return;
      current += (target - current) * 0.2;
      if (Math.abs(target - current) < 0.0008) current = target;
      el.style.setProperty('--p', current.toFixed(4));
      if (current !== target) frame = requestAnimationFrame(update);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const scrollPastCover = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: window.innerHeight, behavior: reduce ? 'auto' : 'smooth' });
  };

  return { coverRef, scrollPastCover };
}
