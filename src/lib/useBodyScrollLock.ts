import { useEffect } from 'react';

/**
 * Keeps the page behind a popup still while the popup is open.
 * `overflow: hidden` alone is not enough on iPhone Safari: a swipe there still scrolls the page
 * behind. Pinning the body in place (and putting it back where it was on close) stops that.
 */
export function useBodyScrollLock(active: boolean): void {
  useEffect(() => {
    if (!active || typeof window === 'undefined') return;
    const { body, documentElement: html } = document;
    const y = window.scrollY;
    // On computers with a visible scrollbar, keep the page from shifting sideways when it disappears.
    const scrollbar = window.innerWidth - html.clientWidth;
    const saved = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
      paddingRight: body.style.paddingRight,
      htmlOverscroll: html.style.overscrollBehavior,
      htmlScrollBehavior: html.style.scrollBehavior,
    };
    body.style.position = 'fixed';
    body.style.top = `-${y}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    body.style.overflow = 'hidden';
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;
    html.style.overscrollBehavior = 'none';
    return () => {
      body.style.position = saved.position;
      body.style.top = saved.top;
      body.style.left = saved.left;
      body.style.right = saved.right;
      body.style.width = saved.width;
      body.style.overflow = saved.overflow;
      body.style.paddingRight = saved.paddingRight;
      html.style.overscrollBehavior = saved.htmlOverscroll;
      // Jump straight back to where the shopper was, without a smooth-scroll animation.
      html.style.scrollBehavior = 'auto';
      window.scrollTo(0, y);
      html.style.scrollBehavior = saved.htmlScrollBehavior;
    };
  }, [active]);
}
