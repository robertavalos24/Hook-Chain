import type { ReadyMadeBag } from './firebase';
import { isItemPublished } from './publishedFilter';

/**
 * Shop helpers for ready-made bags: slugs, price, stock and availability.
 * Pure functions shared by the shop page and the studio.
 */

export interface ProductReviewItem {
  id: string;
  bagId: string;
  bagName?: string;
  bagSlug?: string;
  rating: number;
  customerFirstName: string;
  text: string;
  photoUrl?: string;
  approved: boolean;
  createdAt?: string;
}

export function slugifyBagName(name: string): string {
  return String(name || 'handcrafted-crochet-bag')
    .replace(/^The\s+/i, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getBagSlug(bag: Partial<ReadyMadeBag> & { slug?: string }): string {
  if (bag?.slug && typeof bag.slug === 'string' && bag.slug.trim()) {
    return bag.slug.trim().toLowerCase();
  }
  return slugifyBagName(String(bag?.name || ''));
}

// Helper to identify donated bags (strictly hidden from public boutique)
export function isBagDonated(bag: ReadyMadeBag): boolean {
  if (!bag) return false;
  const s = String(bag.status || '').trim().toLowerCase();
  return Boolean(bag.isDonated === true || s === 'donated' || s.includes('donat'));
}

// Helper to extract numeric price from admin price fields (supports $105, $110, $113, etc.) - NO hardcoded fallbacks
export function getBagPrice(bag: ReadyMadeBag): number {
  if (!bag) return 0;
  const candidates = [
    (bag as any).retailPrice,
    bag.price,
    (bag as any).salePrice,
    (bag as any).sale_price,
    (bag as any).retail_price,
    (bag as any).retailSurcharge
  ];
  for (const c of candidates) {
    if (c !== undefined && c !== null && c !== '') {
      const num = Number(c);
      if (!isNaN(num) && num > 0) return num;
    }
  }
  return 0;
}

// Helper to extract numeric stock exactly as admin uses
export function getBagStock(bag: ReadyMadeBag): number {
  return Number(bag.stock ?? bag.Current_Stock ?? bag.quantity ?? 0);
}

// Helper to determine if a bag is buyable: Active with quantity 1 or more AND a valid price saved in admin
// Phased Out, Donated, Archived, Sold, missing price, or quantity 0 means it isn't for sale.
export function isBagOnHold(bag: ReadyMadeBag): boolean {
  if (!bag) return false;
  if ((bag as any).onHold === true) return true;
  return String(bag.status || '').trim().toLowerCase() === 'on hold';
}

export function availabilityLabel(bag: ReadyMadeBag): string {
  if (isBagOnHold(bag)) return 'On hold';
  if (isBagAvailable(bag)) return 'In stock';
  // Sold-out bags can always be made again, so there's no separate "retired" label
  return 'Sold out';
}

export function isBagAvailable(bag: ReadyMadeBag): boolean {
  if (!bag) return false;
  if (!isItemPublished(bag)) return false;
  if (isBagDonated(bag)) return false;
  if (isBagOnHold(bag)) return false;
  const stock = getBagStock(bag);
  if (stock < 1) return false;
  const price = getBagPrice(bag);
  if (price <= 0) return false;

  if (bag.phasedOut === true || bag.isPhasedOut === true) return false;

  const s = String(bag.status || '').trim().toLowerCase().replace(/[-_\s]+/g, ' ');
  if (
    s === 'phased out' ||
    s === 'archived' ||
    s === 'sold' ||
    s === 'sold out' ||
    s.includes('phased') ||
    s.includes('archived') ||
    s.includes('sold')
  ) {
    return false;
  }

  return s === 'active' || s === 'available' || s === '';
}
