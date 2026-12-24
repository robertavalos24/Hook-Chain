import { slugifyBagName } from './shopBag';

export interface NormalizedStudioReview {
  id: string;
  bagId: string;
  bagSlug: string;
  bagName: string;
  customerFirstName: string;
  rating: number;
  text: string;
  photoUrl: string;
  /** "leather" or "mixed" on a review of a leather sale; empty on every other one. */
  material: string;
  approved: boolean;
  createdAt: string;
  updatedAt: string;
}

function asPlainText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

function asTimestampText(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) {
    const fromNumber = new Date(value);
    return Number.isNaN(fromNumber.getTime()) ? '' : fromNumber.toISOString();
  }
  if (typeof value === 'object') {
    const record = value as { seconds?: number; _seconds?: number; toDate?: () => Date };
    if (typeof record.toDate === 'function') {
      try {
        const date = record.toDate();
        if (date instanceof Date && !Number.isNaN(date.getTime())) return date.toISOString();
      } catch (_) {
        return '';
      }
    }
    const seconds = Number(record.seconds ?? record._seconds);
    if (Number.isFinite(seconds) && seconds > 0) {
      return new Date(seconds * 1000).toISOString();
    }
  }
  return '';
}

/**
 * Turns a Firestore or API review into fields the desk can render.
 * Objects, missing names, and odd photo values become empty strings instead of a crashed page.
 */
export function normalizeStudioReview(raw: unknown): NormalizedStudioReview | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  const id = asPlainText(record.id).trim();
  if (!id) return null;

  const bagName = asPlainText(record.bagName).replace(/^The\s+/i, '').trim();
  const bagSlugRaw = asPlainText(record.bagSlug).trim().toLowerCase();
  const bagSlug = bagSlugRaw || (bagName ? slugifyBagName(bagName) : '');
  const ratingNumber = Number(record.rating);
  const rating = Number.isFinite(ratingNumber)
    ? Math.min(5, Math.max(1, Math.round(ratingNumber)))
    : 5;

  return {
    id,
    bagId: asPlainText(record.bagId).trim() || bagSlug,
    bagSlug,
    bagName,
    customerFirstName: asPlainText(record.customerFirstName || record.customerName).trim(),
    rating,
    text: asPlainText(record.text || record.comment).trim(),
    photoUrl: asPlainText(record.photoUrl).trim(),
    material: asPlainText(record.material),
    approved: record.approved !== false,
    createdAt: asTimestampText(record.createdAt),
    updatedAt: asTimestampText(record.updatedAt),
  };
}

export function normalizeStudioReviewList(raw: unknown): NormalizedStudioReview[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => normalizeStudioReview(item))
    .filter((item): item is NormalizedStudioReview => Boolean(item));
}
