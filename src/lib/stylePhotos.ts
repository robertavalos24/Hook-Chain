/** The photos of a custom order style besides its main one, on the custom order page and in the studio's window. */

/** The other photos of a style, each once. */
export const morePhotos = (main: unknown, photos: unknown): string[] =>
  [...new Set((Array.isArray(photos) ? photos : []).map((url) => String(url ?? '').trim()))].filter((url) => url && url !== main);

/** What some of the shop's own photos show, by the number of the file. */
const KNOWN: Record<string, string> = {
  2401: 'Interior Base Plate & Stud Rivets',
  2395: 'Interior Base Plate & Stud Rivets',
  2393: 'Top Handle Style',
  2331: 'Standard Clutch Silhouette',
  2287: 'Pouch Profile & Texture',
  2390: 'Shoulder Drape & Hand Carriage',
  2304: 'Side Gusset Depth',
  2309: 'Handheld Perspective',
  2340: 'Macro Cord Texture Ridge',
};

/** Which photo a customer looks at: the bag from the front (-1), or one of the others, counted from there. */
export function photoCaption(nth: number, photos: string[], size?: string): string {
  if (nth < 0) return size ? `Front (${size})` : 'Front';
  const file = Object.keys(KNOWN).find((number) => photos[nth]?.includes(number));
  return `${nth + 2} of ${photos.length + 1}${file ? `, ${KNOWN[file]}` : ''}`;
}
