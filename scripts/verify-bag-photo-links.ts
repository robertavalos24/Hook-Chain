/**
 * Checks the photo links the shop builds: no full-size downloads, and the bag page's photo announced
 * by the server being the one the page shows. Run: npm run test:bag-photo-links
 */
import assert from "node:assert/strict";
import { bagPageLeadPhoto, bagPagePhotoProps, optimizeCloudinaryUrl } from "../src/utils/cloudinary";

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
console.log("Bag photo link checks passed.");
