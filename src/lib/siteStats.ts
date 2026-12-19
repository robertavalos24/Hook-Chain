/**
 * Anonymous visitor counts. Each event adds 1 to a daily total on the
 * server; nothing identifies the visitor and no cookies are set.
 * The studio owner's own visits (signed in to the admin) are not counted.
 */
export type SiteStatEvent = 'page_view' | 'product_view' | 'checkout_open' | 'purchase';

function shouldSkip(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    if (window.location.pathname.startsWith('/admin')) return true;
    if (window.sessionStorage.getItem('hc_admin_token')) return true;
    if (navigator.doNotTrack === '1') return true;
    if ((navigator as any).webdriver) return true;
  } catch {
    return true;
  }
  return false;
}

export function trackSiteEvent(event: SiteStatEvent, extra: Record<string, unknown> = {}): void {
  if (shouldSkip()) return;
  const payload: Record<string, unknown> = { event, path: window.location.pathname, ...extra };
  if (event === 'page_view') {
    try {
      if (!window.sessionStorage.getItem('hc_visit')) {
        window.sessionStorage.setItem('hc_visit', '1');
        payload.visit = true;
        payload.ref = document.referrer || '';
      }
    } catch {
      /* private mode: count the page view without a visit */
    }
  }
  const body = JSON.stringify(payload);
  try {
    if (navigator.sendBeacon && navigator.sendBeacon('/api/public/track', new Blob([body], { type: 'application/json' }))) return;
  } catch {
    /* fall through to fetch */
  }
  fetch('/api/public/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
}
