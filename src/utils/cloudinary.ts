/**
 * Hook & Chain Cloudinary CDN & Asset Delivery Helper
 * Resolves Cloudinary cloud name securely via Vite environment variable VITE_CLOUDINARY_CLOUD_NAME.
 */
import { normalizePublicImageUrl } from '../lib/publicMedia';

export const CLOUDINARY_CLOUD_NAME = 
  (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_CLOUDINARY_CLOUD_NAME) || 
  ((globalThis as any).process?.env?.VITE_CLOUDINARY_CLOUD_NAME) || 
  'k8ue88kp';

/**
 * Injects Cloudinary transformations (f_auto,q_auto, sizing) into any Cloudinary URL or public ID.
 * Delivers optimized modern formats (WebP/AVIF) with zero visual quality loss.
 */
export function optimizeCloudinaryUrl(urlOrPublicId: string, transforms = 'f_auto,q_auto'): string {
  if (!urlOrPublicId) return '';
  const clean = normalizePublicImageUrl(urlOrPublicId);
  if (!clean) return '';

  // If it's an existing full Cloudinary delivery URL
  if (clean.includes('res.cloudinary.com') && clean.includes('/image/upload/')) {
    // A saved link that only asks for a smaller file, not a size, would send the full-size photo
    const unsized = '/image/upload/f_auto,q_auto/';
    if (clean.includes(unsized)) return clean.replace(unsized, `/image/upload/${transforms}/`);
    // Avoid double-injecting if transforms are already present
    if (clean.includes('/image/upload/f_auto') || clean.includes('/image/upload/' + transforms)) {
      return clean;
    }
    const uploadIndex = clean.indexOf('/image/upload/');
    const prefix = clean.substring(0, uploadIndex + '/image/upload/'.length);
    const suffix = clean.substring(uploadIndex + '/image/upload/'.length);

    return `${prefix}${transforms}/${suffix}`;
  }

  // If it's another external URL or local path, return safe
  if (clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('/')) {
    return clean;
  }

  // Raw public ID
  const cloud = CLOUDINARY_CLOUD_NAME;
  return `https://res.cloudinary.com/${cloud}/image/upload/${transforms}/${clean.replace(/^\//, '')}`;
}

/**
 * Builds a standardized Cloudinary CDN delivery URL with optional transforms.
 */
export function getCloudinaryImageUrl(publicIdOrUrl: string, transforms = 'f_auto,q_auto'): string {
  return optimizeCloudinaryUrl(publicIdOrUrl, transforms);
}

export function isValidImageUrl(url: string): boolean {
  if (!url) return false;
  const clean = url.trim();
  if (clean.startsWith('data:image/') || clean.includes(';base64,')) {
    return false;
  }
  return clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('/');
}

export interface ImageValidationResult {
  isValid: boolean;
  errorMessage?: string;
  sanitizedUrl?: string;
}

/**
 * Strict atelier guardrail: Prohibits base64 images to prevent 5MB storage limit crashes.
 * Enforces valid http://, https://, or Cloudinary URLs.
 */
export function validateDirectImageUrl(input: string, allowEmpty = true): ImageValidationResult {
  if (!input || !input.trim()) {
    if (allowEmpty) return { isValid: true, sanitizedUrl: '' };
    return { isValid: false, errorMessage: 'Add a photo link.' };
  }
  const clean = input.trim();
  if (clean.startsWith('data:image/') || clean.includes(';base64,')) {
    return {
      isValid: false,
      errorMessage: "That is a photo pasted as data, which the shop can't use. Paste a link to the photo instead (it starts with https://)."
    };
  }
  if (clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('/')) {
    return {
      isValid: true,
      sanitizedUrl: optimizeCloudinaryUrl(clean)
    };
  }
  // Cloudinary public ID shorthand without spaces
  if (!clean.includes(' ') && clean.length < 200 && !clean.includes('data:')) {
    return {
      isValid: true,
      sanitizedUrl: getCloudinaryImageUrl(clean)
    };
  }
  return {
    isValid: false,
    errorMessage: "That doesn't look like a photo link. It should start with https://."
  };
}

export interface ResponsiveImageProps {
  src: string;
  srcSet?: string;
  webpSrcSet?: string;
  sizes: string;
  width: number;
  height: number;
}

/**
 * Generates responsive WebP srcSet + fallback src and explicit width/height attributes
 * to compress images and prevent cumulative layout shift (CLS) without altering visual layout.
 */
export function getResponsiveImageProps(
  urlOrPublicId: string,
  options: { width?: number; height?: number; sizes?: string; widths?: number[]; defaultWidth?: number } = {}
): ResponsiveImageProps {
  const width = options.width || options.defaultWidth || 800;
  const height = options.height || 1000;
  const sizes = options.sizes || '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw';

  if (!urlOrPublicId || !urlOrPublicId.trim()) {
    return { src: '', sizes, width, height };
  }

  const clean = normalizePublicImageUrl(urlOrPublicId);
  if (!clean) {
    return { src: '', sizes, width, height };
  }
  const widths = options.widths && options.widths.length > 0 ? options.widths : [400, 800, 1200];

  // Cloudinary URL or public ID
  if (clean.includes('res.cloudinary.com') && clean.includes('/image/upload/')) {
    const stripped = clean.replace(/\/image\/upload\/[^/]*?(f_auto|q_auto|w_\d+|f_webp)[^/]*\//, '/image/upload/');
    const uploadIndex = stripped.indexOf('/image/upload/');
    const prefix = stripped.substring(0, uploadIndex + '/image/upload/'.length);
    const suffix = stripped.substring(uploadIndex + '/image/upload/'.length);

    const webpSrcSet = widths
      .map((w) => `${prefix}f_webp,q_auto:good,w_${w},c_limit/${suffix} ${w}w`)
      .join(', ');
    const fallbackSrcSet = widths
      .map((w) => `${prefix}f_auto,q_auto:good,w_${w},c_limit/${suffix} ${w}w`)
      .join(', ');
    const fallbackSrc = `${prefix}f_auto,q_auto:good,w_${width},c_limit/${suffix}`;

    return {
      src: fallbackSrc,
      srcSet: fallbackSrcSet,
      webpSrcSet,
      sizes,
      width,
      height,
    };
  }

  // Unsplash URL
  if (clean.includes('images.unsplash.com')) {
    const baseUrl = clean.split('?')[0];
    const webpSrcSet = widths
      .map((w) => `${baseUrl}?auto=format&fit=crop&fm=webp&q=80&w=${w} ${w}w`)
      .join(', ');
    const fallbackSrcSet = widths
      .map((w) => `${baseUrl}?auto=format&fit=crop&q=80&w=${w} ${w}w`)
      .join(', ');
    const fallbackSrc = `${baseUrl}?auto=format&fit=crop&q=80&w=${width}`;

    return {
      src: fallbackSrc,
      srcSet: fallbackSrcSet,
      webpSrcSet,
      sizes,
      width,
      height,
    };
  }

  return {
    src: optimizeCloudinaryUrl(clean),
    sizes,
    width,
    height,
  };
}

/**
 * One photo at the size it is shown, for places without a list of sizes (studio lists, thumbnails,
 * emails, link previews). Without this the browser downloads the camera original, often 4 to 6 MB.
 * The three widths match the shop's own, so the studio reuses files the shop has already made.
 * Photos kept elsewhere, previews not uploaded yet and white-background photos (already sized, and
 * charged for each time they are made again) come back as they are.
 */
export function photoAtWidth(url: string | null | undefined, width: 400 | 800 | 1200): string {
  const clean = normalizePublicImageUrl(url);
  if (!clean.includes('res.cloudinary.com') || !clean.includes('/image/upload/')) return clean;
  if (clean.includes('e_background_removal')) return clean;
  return getResponsiveImageProps(clean, { width }).src;
}

/** The photo a bag's page opens on: its main photo, unless that is already somewhere in the list. */
export function bagPageLeadPhoto(photos: string[], mainPhoto?: string): string {
  const main = normalizePublicImageUrl(mainPhoto);
  return main && !photos.includes(main) ? main : photos[0] || main || '';
}

/**
 * The large photo on a bag's page. The server announces the same files in the page's head, so
 * both must come from here. On phones 68vw picks the 800px file: still two dots per point on the
 * sharpest screens, at half the download.
 */
export function bagPagePhotoProps(photo: string): ResponsiveImageProps {
  return getResponsiveImageProps(photo, {
    width: 1000,
    height: 1250,
    sizes: '(max-width: 640px) 68vw, (max-width: 1024px) 100vw, 50vw'
  });
}

/** The part of an address that only asks for a size, a crop or a type of file. It shows the same photo. */
const SIZING = /^(?:(?:f|q|w|h|c|g|ar|dpr)_[^,]+(?:,|$))+$/;

/**
 * What the site's own copy of a photo is called (see server/photoCopies.ts), or '' for anything but a photo of the shop
 * at Cloudinary. The name is the same in whatever size a page asks for it. An edited photo (another background, a tint)
 * shows something else, so it goes by a name of its own.
 */
export function photoCopyName(address: string): string {
  let path = '';
  try {
    const { hostname, pathname } = new URL(normalizePublicImageUrl(address));
    if (hostname === 'res.cloudinary.com') path = pathname;
  } catch {
    // Not an address: one of the site's own files, or no photo
  }
  const uploads = `/${CLOUDINARY_CLOUD_NAME}/image/upload/`;
  if (!path.startsWith(uploads)) return '';
  const parts = path.slice(uploads.length).split('/');
  while (parts.length > 1 && SIZING.test(parts[0])) parts.shift();
  return parts.join('/');
}
