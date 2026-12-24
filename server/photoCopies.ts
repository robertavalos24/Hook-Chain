/**
 * The site's own copies of the shop's photos. The pages show them when Cloudinary doesn't send a photo
 * (src/lib/photoCopies.ts).
 *
 * They stand in the shop's own database, `photoCopies/<name of the photo>`, one for every photo that visitors see.
 */
import type { Firestore } from "firebase-admin/firestore";
import { isAiPhoto } from "../src/lib/realPhotos";
import { CLOUDINARY_CLOUD_NAME, photoAtWidth, photoCopyName } from "../src/utils/cloudinary";

const COPIES = "photoCopies";
const UPLOADS = `https://res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/image/upload/`;
/** What a browser shows as a picture, and never runs as a page. */
const PICTURE = /^image\/(?:webp|jpeg|png|gif|avif)$/;
/** The database takes records of up to 1 MiB. The copies are about 250 KB. */
const LARGEST = 1_000_000;

export interface PhotoCopy {
  type: string;
  data: Buffer;
  copiedAt: string;
}

const textsIn = (value: unknown): string[] =>
  typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(textsIn) : [];

/** The photos on these records, wherever they stand in them, by the name of their copy. */
export const photosIn = (records: unknown): string[] =>
  [...new Set(textsIn(records).filter((text) => !isAiPhoto(text)).map(photoCopyName).filter(Boolean))];

/** The same for the photos that the pages themselves name, such as "v1789697571/IMG_2396.jpg". Some lack the ending. */
export const photosNamedIn = (pages: string): string[] =>
  [...new Set((pages.match(/\bv\d{10}\/[\w./-]+/g) || []).map((name) => (/\.\w+$/.test(name) ? name : `${name}.jpg`)))];

/** Makes a photo's copy as Cloudinary sends it to the pages. It fails when that is no picture, or too large for a record. */
async function fetchCopy(name: string, ask: typeof fetch): Promise<PhotoCopy> {
  const reply = await ask(photoAtWidth(UPLOADS + name, 1200), { headers: { Accept: "image/webp" }, signal: AbortSignal.timeout(20_000) });
  const type = reply.headers.get("content-type") || "";
  if (!reply.ok || !PICTURE.test(type)) throw new Error(`Cloudinary answered ${reply.status} ${type}`);
  const data = Buffer.from(await reply.arrayBuffer());
  if (!data.length || data.length > LARGEST) throw new Error(`${data.length} bytes`);
  return { type, data, copiedAt: new Date().toISOString() };
}

/**
 * Makes the copies that are missing of these photos, and deletes the copies of any other. Answers with the photos that
 * stay without one, and why: they are tried again the next time.
 */
export async function keepPhotoCopies(db: Firestore, names: string[], ask = fetch): Promise<string[]> {
  const shown = new Set(names.map(encodeURIComponent));
  const kept = (await db.collection(COPIES).select().get()).docs;
  const without: string[] = [];
  for (const id of shown) {
    if (kept.some((copy) => copy.id === id)) continue;
    const name = decodeURIComponent(id);
    try {
      await db.collection(COPIES).doc(id).set(await fetchCopy(name, ask));
    } catch (err: any) {
      without.push(`${name}: ${err?.message || err}`);
    }
  }
  for (const copy of kept) if (!shown.has(copy.id)) await copy.ref.delete();
  return without;
}

/** The copy of a photo, or null when there is none. */
export async function readPhotoCopy(db: Firestore | null, name: string): Promise<PhotoCopy | null> {
  const copy = db && name ? await db.collection(COPIES).doc(encodeURIComponent(name)).get() : null;
  return copy?.exists ? (copy.data() as PhotoCopy) : null;
}
