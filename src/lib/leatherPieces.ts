/**
 * Hook & Chain Leather pieces: the leather bags shown (with prices) on /leather.
 * Kept apart from the crochet catalog on purpose, so leather never appears in the
 * crochet boutique, the Square catalog sync or the Google Shopping feed.
 * Shared by the server (validation) and the admin editor.
 */

import { cleanReadyDate, takesPreorders } from './preorders';
import type { HoldDeposit } from './heldBags';
import { orderLines, type OrderMaterial } from './saleMaterial';

export type LeatherStatus = 'available' | 'on-hold' | 'made-to-order' | 'sold-out';

/** Who bought a sold bag, and whether they were asked for a review. */
export interface LeatherReviewAsk {
  customerName: string;
  customerEmail: string;
  /** False for a bag marked sold by hand: the studio types in who bought it. */
  hasOrder: boolean;
  /** False while its order isn't marked shipped, picked up or delivered. */
  arrived: boolean;
  state: 'not-asked' | 'asked' | 'reviewed';
  /** Empty when they weren't asked, or were before dates were kept. */
  askedAt: string;
}

export interface LeatherPiece {
  id: string;
  name: string;
  size: string;
  colour: string;
  details: string;
  price: number; // whole US dollars
  photos: string[];
  status: LeatherStatus;
  visible: boolean;
  sortOrder: number;
  /** Customers can order one made for them, up to the shop's preorder limit. */
  preorder?: boolean;
  /** When a preorder should be ready ("2027-03-15"). */
  preorderReady?: string;
  /** What the bag cost to make, in dollars. Private to the studio; null until it is typed in. */
  cost?: number | null;
  /** Hours spent stitching it. Private to the studio; null until it is typed in. */
  hours?: number | null;
  /** The order that bought it, once it has sold through the site or the register. */
  soldOrderId?: string;
  /** Who bought it, when it was marked sold by hand and the studio asked them for a review. */
  handSaleId?: string;
  /** Asking its buyer for a review. Only the admin's list has it, on sold bags. */
  review?: LeatherReviewAsk;
  /** The hold it is under, when a deposit was asked for. */
  holdId?: string;
  /** That hold's customer and link. Only the admin's list has it. */
  deposit?: HoldDeposit;
  createdAt?: string;
  updatedAt?: string;
}

export const LEATHER_STATUS_LABEL: Record<LeatherStatus, string> = {
  available: 'Available',
  'on-hold': 'On hold',
  'made-to-order': 'Made to order',
  'sold-out': 'Sold'
};

/** The one-tap statuses on each bag in Admin → Leather bags. */
export const LEATHER_QUICK_STATUSES: LeatherStatus[] = ['available', 'on-hold', 'sold-out'];

export const LEATHER_MAX_PHOTOS = 8;
export const LEATHER_MAX_PRICE = 20000;
export const LEATHER_MAX_HOURS = 1000;

const STATUSES = new Set<LeatherStatus>(['available', 'on-hold', 'made-to-order', 'sold-out']);

const text = (v: unknown, max: number) =>
  String(v ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

/** Only https photo links; Cloudinary or any https image host the studio pastes. */
export function cleanPhotoUrl(v: unknown): string {
  const s = String(v ?? '').trim();
  if (!s || s.length > 600) return '';
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:') return '';
    return u.toString();
  } catch {
    return '';
  }
}

/** "$1,250" / "1250.00" / 1250 -> 1250. Returns NaN when it isn't a usable price. */
export function parseLeatherPrice(v: unknown): number {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v) : NaN;
  const s = String(v ?? '').replace(/[$,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
  return Math.round(Number(s));
}

/** "$85.50" -> 85.5, "" -> null. Returns NaN when it isn't a usable number. */
function parseAmount(v: unknown, max: number): number | null {
  const s = String(v ?? '').replace(/[$,\s]/g, '');
  if (!s) return null;
  const n = /^(\d+(\.\d*)?|\.\d+)$/.test(s) ? Math.round(Number(s) * 100) / 100 : NaN;
  return n <= max ? n : NaN;
}

export type CleanResult = { ok: true; piece: Omit<LeatherPiece, 'id' | 'createdAt' | 'updatedAt'> } | { ok: false; error: string };

export function cleanLeatherPieceInput(raw: any): CleanResult {
  const name = text(raw?.name, 80);
  if (!name) return { ok: false, error: 'Give the bag a name.' };
  const price = parseLeatherPrice(raw?.price);
  if (!Number.isFinite(price) || price < 1) return { ok: false, error: 'Add a price in dollars, for example 450.' };
  if (price > LEATHER_MAX_PRICE) return { ok: false, error: `The price looks too high (over $${LEATHER_MAX_PRICE.toLocaleString('en-US')}).` };
  // Left out when they weren't sent, so the save keeps the ones on file.
  const making: Pick<LeatherPiece, 'cost' | 'hours'> = {};
  if (raw?.cost !== undefined) {
    making.cost = parseAmount(raw.cost, LEATHER_MAX_PRICE);
    if (Number.isNaN(making.cost)) return { ok: false, error: 'Type what the bag cost you as a number, for example 85.50, or leave it empty.' };
  }
  if (raw?.hours !== undefined) {
    making.hours = parseAmount(raw.hours, LEATHER_MAX_HOURS);
    if (Number.isNaN(making.hours)) return { ok: false, error: 'Type the hours as a number, for example 12.5, or leave them empty.' };
  }
  const status: LeatherStatus = STATUSES.has(raw?.status) ? raw.status : 'available';
  const photosIn: unknown[] = Array.isArray(raw?.photos)
    ? raw.photos
    : String(raw?.photos ?? '').split(/[\n,]+/);
  const photos: string[] = [];
  for (const p of photosIn) {
    const url = cleanPhotoUrl(p);
    if (url && !photos.includes(url)) photos.push(url);
    if (photos.length >= LEATHER_MAX_PHOTOS) break;
  }
  // Left out when it wasn't sent, so the save keeps what is on file.
  const preorders: Pick<LeatherPiece, 'preorder' | 'preorderReady'> = {};
  if (raw?.preorder !== undefined) {
    preorders.preorder = raw.preorder === true;
    preorders.preorderReady = cleanReadyDate(raw?.preorderReady);
    if (preorders.preorder && !preorders.preorderReady) return { ok: false, error: 'Add the date a preorder should be ready.' };
  }
  const sortOrder = Number.isFinite(Number(raw?.sortOrder)) ? Math.max(0, Math.min(9999, Math.round(Number(raw.sortOrder)))) : 0;
  return {
    ok: true,
    piece: {
      name,
      size: text(raw?.size, 40),
      colour: text(raw?.colour, 40),
      details: text(raw?.details, 600),
      price,
      photos,
      status,
      visible: raw?.visible !== false,
      sortOrder,
      ...preorders,
      ...making
    }
  };
}

export function sortLeatherPieces<T extends Pick<LeatherPiece, 'sortOrder' | 'status' | 'createdAt'>>(list: T[]): T[] {
  const rank = (s: LeatherStatus) => (s === 'sold-out' ? 1 : 0);
  return [...list].sort(
    (a, b) =>
      rank(a.status) - rank(b.status) ||
      (a.sortOrder || 0) - (b.sortOrder || 0) ||
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  );
}

/** What shoppers' browsers are sent about a bag. Its cost, hours and buyer stay in the studio. */
export const publicLeatherFields = (p: any) => ({
  id: p.id, name: p.name, size: p.size || '', colour: p.colour || '', details: p.details || '',
  price: p.price, photos: Array.isArray(p.photos) ? p.photos : [], status: p.status,
  ...(takesPreorders(p) ? { preorder: true, preorderReady: p.preorderReady } : {})
});

const known = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

/** What is left of the money after the bag's cost, and what that comes to for each hour of stitching. */
export function leatherEarnings(money: number, cost?: number | null, hours?: number | null): { kept: number | null; perHour: number | null } {
  if (!known(cost)) return { kept: null, perHour: null };
  const kept = Math.round((money - cost) * 100) / 100;
  return { kept, perHour: known(hours) && hours > 0 ? Math.round((kept / hours) * 100) / 100 : null };
}

/** Cost and hours of the leather bags in an order, read from the bags. `missing` counts the ones with no cost typed in. */
export function leatherMaking(order: any, bags: Array<Pick<LeatherPiece, 'id' | 'cost' | 'hours'>>): { cost: number; hours: number | null; missing: number } {
  const lines = orderLines(order).filter((line) => line.leather).map((line) => ({ id: line.id, quantity: line.quantity }));
  if (!lines.length && order?.material === 'leather') lines.push({ id: String(order.bagId || ''), quantity: 1 });
  let cost = 0;
  let hours: number | null = lines.length ? 0 : null;
  let missing = 0;
  for (const line of lines) {
    const bag = bags.find((b) => b.id === line.id);
    if (known(bag?.cost)) cost += (bag!.cost as number) * line.quantity;
    else missing += 1;
    // Half the hours would make the pay for each hour look better than it was.
    hours = hours !== null && known(bag?.hours) ? hours + (bag!.hours as number) * line.quantity : null;
  }
  return { cost: Math.round(cost * 100) / 100, hours, missing };
}

export function formatLeatherPrice(price: number): string {
  return `$${Math.round(price).toLocaleString('en-US')}`;
}

/**
 * The studio's "editorial white" look for a Cloudinary photo: background removed,
 * soft shadow underneath, bag centred on a white 4:5 canvas. Only rewrites the
 * studio's own Cloudinary upload links; anything else comes back unchanged.
 */
export const WHITE_BACKGROUND_TRANSFORM =
  'e_background_removal/e_dropshadow:azimuth_180;elevation_82;spread_60/e_trim/c_fit,w_1240,h_1400/c_lpad,w_1600,h_2000,b_white/f_jpg,q_auto:best';

export function whiteBackgroundUrl(url: string, cloudName = 'k8ue88kp'): string {
  const marker = `res.cloudinary.com/${cloudName}/image/upload/`;
  const i = url.indexOf(marker);
  if (i < 0 || url.includes('e_background_removal')) return url;
  const at = i + marker.length;
  return `${url.slice(0, at)}${WHITE_BACKGROUND_TRANSFORM}/${url.slice(at)}`;
}

export function hasWhiteBackground(url: string): boolean {
  return url.includes('e_background_removal');
}

/**
 * Two Belgrave 31 photos showed the photographer in the turn-lock. The leather page shows
 * these retouched copies in their place; the originals stay in Cloudinary and on the bag record.
 */
const RETOUCHED_PHOTOS: Record<string, string> = {
  'Leather/belgrave-31-cream-front.jpg': '/leather-photos/belgrave-31-cream-front.jpg',
  'Leather/belgrave-31-cream-charm.jpg': '/leather-photos/belgrave-31-cream-charm.jpg',
};

export function retouchedPhoto(url: string): string {
  const original = url.match(/^https:\/\/res\.cloudinary\.com\/k8ue88kp\/image\/upload\/(?:v\d+\/)?(.+)$/);
  return (original && RETOUCHED_PHOTOS[original[1]]) || url;
}

/**
 * The first two leather bags, added once by the server (see seedFirstLeatherBags in server.ts).
 * After that they live in the database and are edited in Admin → Leather bags like any other bag.
 */
export const FIRST_LEATHER_BAGS: Array<Omit<LeatherPiece, 'createdAt' | 'updatedAt'>> = [
  {
    id: 'belgrave-25-orange',
    name: 'Belgrave 25',
    size: '25 cm',
    colour: 'Orange',
    details: 'Togo top-grain pebbled leather, lined in Togo leather, with gold-plated hardware.',
    price: 1100,
    photos: ['https://res.cloudinary.com/k8ue88kp/image/upload/v1797773409/Leather/belgrave-25-cream-centered.jpg'],
    status: 'available',
    visible: true,
    sortOrder: 1,
  },
  {
    id: 'belgrave-31-caramel',
    name: 'Belgrave 31',
    size: '31 cm',
    colour: 'Caramel',
    details: 'Epsom leather with a polyurethane lining and silver-plated hardware.',
    price: 350,
    photos: [
      'https://res.cloudinary.com/k8ue88kp/image/upload/v1797772638/Leather/belgrave-31-cream-front.jpg',
      'https://res.cloudinary.com/k8ue88kp/image/upload/v1797772639/Leather/belgrave-31-cream-charm.jpg',
      'https://res.cloudinary.com/k8ue88kp/image/upload/v1797772639/Leather/belgrave-31-inside.jpg',
    ],
    status: 'available',
    visible: true,
    sortOrder: 2,
  },
];

/** "Belgrave 25 - Orange", the same way crochet bags are named, so the register splits style and colour. */
export function leatherBagName(piece: Pick<LeatherPiece, 'name' | 'colour'>): string {
  const name = String(piece?.name || '').replace(/^The\s+/i, '').trim() || 'Leather bag';
  const colour = String(piece?.colour || '').trim();
  return colour && !name.toLowerCase().includes(colour.toLowerCase()) ? `${name} - ${colour}` : name;
}

/** Who the studio typed in as the buyer of a bag it marked sold by hand. */
export function readBuyerToAsk(body: any): { name: string; email: string } | { error: string } {
  const name = text(body?.name, 80);
  const email = text(body?.email, 200).toLowerCase();
  if (!name) return { error: 'Add the buyer’s name.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { error: email ? 'That email address doesn’t look right. Please check it.' : 'Add the buyer’s email.' };
  return { name, email };
}

/** Whether a review is about crochet, leather, or a sale of both. One the studio typed in only knows its bag. */
export function reviewMaterial(review: { material?: string; bagId?: string }, leatherIds: Set<string>): OrderMaterial {
  if (review.material === 'leather' || review.material === 'mixed') return review.material;
  return review.bagId && leatherIds.has(String(review.bagId)) ? 'leather' : 'crochet';
}

/** A leather bag as the register shows it. Each one is a single bag; only an available one can be sold. */
export function leatherRegisterBag(piece: LeatherPiece) {
  const stock = piece.status === 'available' ? 1 : 0;
  const photo = retouchedPhoto(String(piece.photos?.[0] || ''));
  return {
    id: String(piece.id),
    name: leatherBagName(piece),
    price: Number(piece.price) || 0,
    retailPrice: Number(piece.price) || 0,
    stock,
    Current_Stock: stock,
    imageUrl: photo || undefined,
    category: 'Leather',
    material: 'leather' as const,
    // "On hold" or "Made to order" on the tile, where a sold bag just says "Sold out"
    unavailableLabel: stock > 0 || piece.status === 'sold-out' ? undefined : LEATHER_STATUS_LABEL[piece.status]
  };
}
