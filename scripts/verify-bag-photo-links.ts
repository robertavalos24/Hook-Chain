/**
 * Checks the photo links the shop builds: no full-size downloads, and the bag page's photo announced
 * by the server being the one the page shows. Run: npm run test:bag-photo-links
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { bagPageLeadPhoto, bagPagePhotoProps, optimizeCloudinaryUrl, photoAtWidth } from "../src/utils/cloudinary";

const base = "https://res.cloudinary.com/k8ue88kp/image/upload/";
const sized = "f_auto,q_auto,c_fill,w_800,h_1000";

assert.equal(optimizeCloudinaryUrl(`${base}v1/IMG_1.jpg`, sized), `${base}${sized}/v1/IMG_1.jpg`);
assert.equal(optimizeCloudinaryUrl(`${base}f_auto,q_auto/v1/IMG_1.jpg`, sized), `${base}${sized}/v1/IMG_1.jpg`, "a saved link without a size gets one");
assert.equal(optimizeCloudinaryUrl(`${base}f_auto,q_auto/v1/IMG_1.jpg`), `${base}f_auto,q_auto/v1/IMG_1.jpg`);
assert.equal(optimizeCloudinaryUrl(`${base}f_auto,q_auto,w_400/v1/IMG_1.jpg`, sized), `${base}f_auto,q_auto,w_400/v1/IMG_1.jpg`, "a link with its own size is left alone");

assert.equal(bagPageLeadPhoto(["a.jpg", "b.jpg"], "b.jpg"), "a.jpg", "a main photo already in the list doesn't jump ahead");
assert.equal(bagPageLeadPhoto(["a.jpg"], "c.jpg"), "c.jpg");
assert.equal(bagPageLeadPhoto([], "c.jpg"), "c.jpg");
assert.equal(bagPageLeadPhoto(["a.jpg"], ""), "a.jpg");
assert.equal(bagPageLeadPhoto([]), "");

assert.match(bagPagePhotoProps(`${base}v1/IMG_1.jpg`).webpSrcSet || "", /w_800,c_limit\/v1\/IMG_1\.jpg 800w/);
assert.equal(bagPagePhotoProps("https://i.imgur.com/x.jpg").webpSrcSet, undefined, "photos kept elsewhere aren't announced");
assert.equal(bagPagePhotoProps("").webpSrcSet, undefined);

// One photo at the size it is shown
const at400 = `${base}f_auto,q_auto:good,w_400,c_limit/v1/IMG_1.jpg`;
assert.equal(photoAtWidth(`${base}v1/IMG_1.jpg`, 400), at400);
assert.equal(photoAtWidth(`${base}f_auto,q_auto/v1/IMG_1.jpg`, 400), at400, "a saved link without a size gets one");
assert.equal(photoAtWidth(at400, 400), at400, "sizing twice changes nothing");
assert.ok(bagPagePhotoProps(`${base}v1/IMG_1.jpg`).srcSet?.includes(photoAtWidth(`${base}v1/IMG_1.jpg`, 800)), "the studio reuses the shop's files");
const white = `${base}e_background_removal/f_jpg,q_auto:best/v1/IMG_1.jpg`;
assert.equal(photoAtWidth(white, 400), white, "a white-background photo is never made again");
assert.equal(photoAtWidth("blob:https://hookandchain.co/1", 400), "blob:https://hookandchain.co/1", "a preview not uploaded yet still shows");
assert.equal(photoAtWidth("/leather-photos/a.jpg", 400), "/leather-photos/a.jpg");
assert.equal(photoAtWidth(undefined, 400), "");

// Every photo on a page goes through a helper that sizes it, or is one of the few that can't be a camera original.
const NOT_CAMERA_ORIGINALS = [
  /^["'](?:\/|\{)/, // the site's own files
  /^(?:COVER_|coverPhoto|lookbookSrc|NOTHING)/, // built with a size
  /^(?:r|heroResponsive|mainImgProps|cardImgProps|img|archResponsive)\.src/, // from getResponsiveImageProps
  /^photo$|^"\$\{logoSrc\}"$/, // the register's tiles, sized by tilePhoto(), and the logo on the printed sign
  /^(?:photoPreview|preview \|\| photoAtWidth|activeTintedCutoutUrl|qrSrc|qrDataUrl|p\.imageUrl)/, // made in the browser, or Instagram's own
];
const unsized: string[] = [];
for (const entry of readdirSync("src", { recursive: true }) as string[]) {
  if (!entry.endsWith(".tsx") || entry.endsWith("EditorialBrandStory.tsx")) continue; // that one is not used by any page
  for (const tag of readFileSync(`src/${entry}`, "utf8").matchAll(/<img\b[\s\S]*?\bsrc=(?:\{\s*([\s\S]*?)\}\s|("[^"]*"))/g)) {
    const src = (tag[1] ?? tag[2]).trim();
    if (/^(?:photoAtWidth|optimizeCloudinaryUrl)\(/.test(src) || NOT_CAMERA_ORIGINALS.some((ok) => ok.test(src))) continue;
    unsized.push(`${entry}: ${src.slice(0, 80)}`);
  }
}
assert.deepEqual(unsized, [], "these photos would download at full camera size; wrap them in photoAtWidth()");
console.log("Bag photo link checks passed.");
