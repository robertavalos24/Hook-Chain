/**
 * When Cloudinary doesn't send one of the shop's photos, the page shows the site's own copy of it
 * (server/photoCopies.ts keeps them). What a page does about a photo that is missing only happens
 * when there is no copy either.
 */
import { photoCopyName } from '../utils/cloudinary';

/** Where the copies are, each under the name of its photo. */
export const PHOTO_COPIES = '/photos/';

/** Puts the copy in the place of a photo that didn't come. False for any other picture, and for the copy itself. */
export function showOwnCopy(photo: HTMLImageElement): boolean {
  const sharp = photo.src.replace(',e_blur:1600', '');
  const name = photoCopyName(sharp);
  if (!name) return false;
  // The soft background of the front page: the browser blurs the copy as Cloudinary blurs the photo
  if (sharp !== photo.src) photo.style.filter = 'blur(1.7vw)';
  // The other sizes of the photo go before its address, and they are at Cloudinary as well
  const sizes = photo.closest('picture')?.querySelectorAll('source') || [];
  [photo, ...sizes].forEach((list) => list.removeAttribute('srcset'));
  photo.src = PHOTO_COPIES + name;
  return true;
}

/** Does so from now on for every photo on the page, before the photo's own part of the page hears that it didn't come. */
export function showOwnCopies(page: Window): void {
  page.addEventListener('error', (event) => {
    const photo = event.target as HTMLImageElement | null;
    if (photo?.nodeName === 'IMG' && showOwnCopy(photo)) event.stopPropagation();
  }, true);
}
