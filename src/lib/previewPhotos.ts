/**
 * Picks the custom-order preview from real photos of bags the studio has made.
 * No photo is ever recoloured or edited: when no photo matches every choice,
 * the closest real one is shown and the page says how the customer's bag will differ.
 *
 * Photos come from the ready-made and archived bags (name, colour and the
 * "Additions:" line of their description) plus a short curated list below.
 * A new bag listed with "Additions: Fringe" is picked up automatically.
 */

export type BagModel = 'sam' | 'chelsea' | 'ella';
export type BagFeature =
  | 'fringe'
  | 'sequins'
  | 'sparkle'
  | 'top-handle'
  | 'braided'
  | 'icord'
  | 'inlayed'
  | 'pouch'
  | 'leatherette';

/** Add-ons that change how the bag looks the most; a photo must show these to count as a match. */
export const ADD_ON_FEATURES: BagFeature[] = ['fringe', 'sequins', 'sparkle'];

/**
 * Handle styles change the bag's shape, so the photo follows the chosen style before the colour:
 * a different colour is easy to picture, a different shape is not.
 */
export const HANDLE_FEATURES: BagFeature[] = ['pouch', 'top-handle', 'inlayed', 'braided', 'icord'];

export interface PreviewPhoto {
  url: string;
  model: BagModel;
  /** Chelsea sizes */
  variant?: 'regular' | 'double' | 'mini';
  colour: string;
  features: BagFeature[];
}

export interface PreviewChoice {
  model: BagModel | null;
  variant?: 'regular' | 'double' | 'mini';
  colour: string;
  features: BagFeature[];
}

export interface PreviewMatch {
  photo: PreviewPhoto;
  colourMatches: boolean;
  /** Chosen add-ons and handles the photo shows */
  shown: BagFeature[];
  /** Chosen add-ons and handles the photo doesn't show */
  missing: BagFeature[];
}

const CLD = 'https://res.cloudinary.com/k8ue88kp/image/upload';

/** Real photos that aren't (or aren't only) listed as shop bags. */
export const CURATED_PHOTOS: PreviewPhoto[] = [
  // Checked by eye: each entry claims only what the photo shows.
  { url: `${CLD}/v1789265005/IMG_2341.jpg`, model: 'sam', colour: 'black', features: ['fringe'] },
  { url: `${CLD}/v1789265101/IMG_2305_1.jpg`, model: 'sam', colour: 'chocolate', features: ['fringe'] },
  { url: `${CLD}/v1789265003/IMG_2361.jpg`, model: 'sam', colour: 'red', features: ['top-handle', 'braided'] },
  { url: `${CLD}/v1788376568/IMG_2315.jpg`, model: 'sam', colour: 'burgundy', features: ['pouch'] },
  { url: `${CLD}/v1789265013/IMG_2331.jpg`, model: 'sam', colour: 'red', features: ['pouch'] },
  { url: `${CLD}/v1789679597/IMG_2390.jpg`, model: 'sam', colour: 'red (p)', features: ['top-handle'] }
];

export function modelOf(text: string): BagModel | null {
  const t = String(text || '').toLowerCase();
  if (t.includes('chelsea')) return 'chelsea';
  if (t.includes('ella')) return 'ella';
  if (t.includes('sam') || t.includes('clutch')) return 'sam';
  return null;
}

export function chelseaVariantOf(text: string): PreviewPhoto['variant'] {
  const t = String(text || '').toLowerCase();
  if (t.includes('double')) return 'double';
  if (t.includes('mini') || t.includes('purse')) return 'mini';
  return 'regular';
}

/** Reads add-ons and handles from free text (an option name, or a bag's description). */
export function featuresIn(text: string): BagFeature[] {
  const t = String(text || '').toLowerCase();
  const out = new Set<BagFeature>();
  if (/fringe/.test(t)) out.add('fringe');
  if (/sequin/.test(t)) out.add('sequins');
  if (/sparkl|glitter|metallic/.test(t)) out.add('sparkle');
  if (/i[\s-]?cord/.test(t)) out.add('icord');
  if (/braid/.test(t)) out.add('braided');
  if (/inlay/.test(t)) out.add('inlayed');
  if (/no handle|pouch/.test(t)) out.add('pouch');
  if (/top handle|top-handle/.test(t) && !out.has('pouch')) out.add('top-handle');
  if (/leather|pu\b/.test(t)) out.add('leatherette');
  return [...out];
}

export function normalizeColour(raw: string): string {
  return String(raw || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Turns the shop's bag list into preview photos (real photos only). */
export function photosFromCatalog(bags: any[]): PreviewPhoto[] {
  const out: PreviewPhoto[] = [];
  for (const b of bags || []) {
    const name = String(b?.name || '');
    const desc = String(b?.description || '');
    const base = desc.match(/Base (?:Bag|Item):\s*([^\n/]+)/i)?.[1] || name;
    const model = modelOf(base) || modelOf(name);
    if (!model) continue;
    const url = String(b?.photoUrl || b?.imageUrl || (Array.isArray(b?.photos) ? b.photos[0] : '') || '');
    if (!/^https?:\/\//.test(url)) continue;
    const colour =
      String(b?.color || '') ||
      desc.match(/Colou?r\/Yarn:\s*([^\n/]+)/i)?.[1] ||
      name.split(/\s[-–—]\s/).slice(1).join(' ');
    const additions = desc.match(/Additions:\s*([^\n]+)/i)?.[1] || '';
    out.push({
      url,
      model,
      variant: model === 'chelsea' ? chelseaVariantOf(base) : undefined,
      colour: normalizeColour(colour),
      features: featuresIn(`${additions} ${name} ${desc.includes('braided handle') ? 'braided' : ''}`)
    });
  }
  return out;
}

/** Curated photos first, then shop photos, without repeating the same image. */
export function buildPhotoLibrary(catalogBags: any[], extra: PreviewPhoto[] = CURATED_PHOTOS): PreviewPhoto[] {
  const seen = new Set<string>();
  const key = (u: string) => u.split('/').pop()?.split('?')[0] || u;
  const out: PreviewPhoto[] = [];
  for (const p of [...extra, ...photosFromCatalog(catalogBags)]) {
    const k = key(p.url);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(p);
  }
  return out;
}

function colourMatches(a: string, b: string): boolean {
  const x = normalizeColour(a);
  const y = normalizeColour(b);
  if (!x || !y) return false;
  return x === y || x.replace(/\s*\(p\)/, '') === y.replace(/\s*\(p\)/, '');
}

/** Best real photo for the customer's choices, or null when none of this bag exists. */
export function pickPreviewPhoto(library: PreviewPhoto[], choice: PreviewChoice): PreviewMatch | null {
  if (!choice.model) return null;
  const wanted = new Set(choice.features);
  let best: { score: number; m: PreviewMatch } | null = null;
  for (const photo of library) {
    if (photo.model !== choice.model) continue;
    const has = new Set(photo.features);
    const shown = choice.features.filter((f) => has.has(f));
    const missing = choice.features.filter((f) => !has.has(f));
    const colourOk = colourMatches(photo.colour, choice.colour);
    let score = 0;
    for (const f of shown) score += ADD_ON_FEATURES.includes(f) ? 8 : HANDLE_FEATURES.includes(f) ? 10 : 3;
    for (const f of missing) score -= ADD_ON_FEATURES.includes(f) ? 2 : 0;
    // A photo with fringe or sequins the customer didn't choose would mislead.
    for (const f of photo.features) if (ADD_ON_FEATURES.includes(f) && !wanted.has(f)) score -= 9;
    // So would a photo showing a different handle style from the one chosen.
    const showsChosenHandle = shown.some((f) => HANDLE_FEATURES.includes(f));
    const showsOtherHandle = photo.features.some((f) => HANDLE_FEATURES.includes(f) && !wanted.has(f));
    if (choice.features.some((f) => HANDLE_FEATURES.includes(f)) && !showsChosenHandle && showsOtherHandle) score -= 4;
    if (colourOk) score += 6;
    if (choice.model === 'chelsea' && choice.variant) score += photo.variant === choice.variant ? 5 : -3;
    if (!best || score > best.score) best = { score, m: { photo, colourMatches: colourOk, shown, missing } };
  }
  return best?.m || null;
}

/** Other real bags in the chosen colour, so the yarn can be seen on a real bag. */
export function photosInColour(library: PreviewPhoto[], colour: string, exceptUrl?: string): PreviewPhoto[] {
  return library.filter((p) => colourMatches(p.colour, colour) && p.url !== exceptUrl).slice(0, 4);
}

const FEATURE_WORDS: Record<BagFeature, string> = {
  fringe: 'fringe',
  sequins: 'sequins',
  sparkle: 'sparkly yarn',
  'top-handle': 'a top handle',
  braided: 'a braided handle',
  icord: 'an I-cord handle',
  inlayed: 'an inlayed handle',
  pouch: 'no handle',
  leatherette: 'a leatherette bottom'
};

export function describeFeatures(features: BagFeature[]): string {
  const words = features.filter((f) => !(f === 'top-handle' && (features.includes('braided') || features.includes('icord')))).map((f) => FEATURE_WORDS[f]);
  if (words.length <= 1) return words.join('');
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

function titleCase(s: string): string {
  return s.replace(/\s*\(p\)/i, '').replace(/\b([a-z])/g, (c) => c.toUpperCase());
}

/**
 * Plain caption for the preview, e.g.
 * "Photo of a bag we made: Black, with fringe." + "Yours: Purple, with fringe."
 */
export function previewCaption(
  match: PreviewMatch,
  choice: PreviewChoice,
  chosenColourLabel: string
): { photo: string; yours: string | null; noPhotoYet: string | null } {
  const photoBits = describeFeatures(match.photo.features.filter((f) => ADD_ON_FEATURES.includes(f) || choice.features.includes(f)));
  const photo = `Photo of a bag we made: ${titleCase(match.photo.colour) || 'another colour'}${photoBits ? `, with ${photoBits}` : ''}.`;
  const missingAddOns = match.missing.filter((f) => ADD_ON_FEATURES.includes(f));
  const noPhotoYet = missingAddOns.length
    ? `We don’t have a photo with ${describeFeatures(missingAddOns)} on this bag yet.`
    : null;
  const differs = !match.colourMatches || match.missing.length > 0;
  if (!differs) return { photo, yours: null, noPhotoYet };
  const yoursBits = describeFeatures(choice.features);
  return { photo, yours: `Yours: ${titleCase(normalizeColour(chosenColourLabel)) || 'your colour'}${yoursBits ? `, with ${yoursBits}` : ''}.`, noPhotoYet };
}
