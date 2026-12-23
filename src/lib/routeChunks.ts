import { fetchPublicCatalog } from './publicCatalogFetch';

/**
 * Page code loaders, shared by React.lazy in App.tsx and by the page-change handler,
 * so a page's code (and the bag list it needs) can be fetched before the transition starts.
 * Without this the transition would capture the "Opening this page…" placeholder and the
 * real page would pop in afterwards.
 */
export const loadCommission = () => import('../pages/CommissionBuilder');
export const loadBoutique = () => import('../pages/Boutique');
export const loadArchive = () => import('../pages/Archive');
export const loadPolicies = () => import('../pages/Policies');
export const loadTerms = () => import('../pages/Terms');
export const loadAbout = () => import('../pages/About');
export const loadContact = () => import('../pages/Contact');
export const loadCustomerOrder = () => import('../pages/CustomerOrderPage');
export const loadLeaveReview = () => import('../pages/LeaveReview');
export const loadMarkets = () => import('../pages/Markets');
export const loadLeather = () => import('../pages/Leather');

const NEEDS_CATALOG = /^\/(boutique|commission|archive)(\/|$)|^\/(home)?$/;

/** Starts loading what `pathname` needs; resolves when it is ready (never rejects). */
export function preloadRoute(pathname: string): Promise<unknown> {
  const jobs: Promise<unknown>[] = [];
  if (/^\/boutique(\/|$)/.test(pathname)) jobs.push(loadBoutique());
  else if (/^\/commission(\/|$)/.test(pathname)) jobs.push(loadCommission());
  else if (/^\/archive(\/|$)/.test(pathname)) jobs.push(loadArchive());
  else if (/^\/policies(\/|$)/.test(pathname)) jobs.push(loadPolicies());
  else if (/^\/terms(\/|$)/.test(pathname)) jobs.push(loadTerms());
  else if (/^\/(about|our-story|story)(\/|$)/.test(pathname)) jobs.push(loadAbout());
  else if (/^\/contact(\/|$)/.test(pathname)) jobs.push(loadContact());
  else if (/^\/orders?\//.test(pathname)) jobs.push(loadCustomerOrder());
  else if (/^\/review\//.test(pathname)) jobs.push(loadLeaveReview());
  else if (/^\/find-us(\/|$)/.test(pathname)) jobs.push(loadMarkets());
  else if (/^\/leather(\/|$)/.test(pathname)) jobs.push(loadLeather());
  if (NEEDS_CATALOG.test(pathname)) jobs.push(fetchPublicCatalog());
  return Promise.all(jobs.map((j) => j.catch(() => undefined)));
}
