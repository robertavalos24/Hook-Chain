/**
 * The site's own copies of the shop's photos, shown when Cloudinary doesn't send them. There is one of every photo that
 * visitors see, the page asks for it under the right name, and what isn't shown any more isn't kept either.
 * The last part goes through the built server with a database and a Cloudinary of its own. Run after `npm run build`:
 * npm run test:photo-copies
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { keepPhotoCopies, photosIn, photosNamedIn, readPhotoCopy } from "../server/photoCopies";
import { whiteBackgroundUrl } from "../src/lib/leatherPieces";
import { PHOTO_COPIES, showOwnCopies, showOwnCopy } from "../src/lib/photoCopies";
import { getResponsiveImageProps, optimizeCloudinaryUrl, photoAtWidth, photoCopyName } from "../src/utils/cloudinary";
import { memoryDb } from "./memoryDb";
import { startStudioServer } from "./studioServer";

const UPLOADS = "https://res.cloudinary.com/k8ue88kp/image/upload/";
const COVER = "v1789697571/IMG_2396.jpg";
const WHITE = whiteBackgroundUrl(`${UPLOADS}v1797772639/Leather/tote.jpg`);

// ---- However a page asks for a photo, the photo keeps one name ----
const addressesIn = (list = "") => list.split(", ").map((entry) => entry.split(" ")[0]);
for (const photo of [COVER, "v1797772639/Leather/belgrave-31-inside.jpg", "IMG_2512.jpg"]) {
  const address = UPLOADS + photo;
  const { src, srcSet, webpSrcSet } = getResponsiveImageProps(address);
  const asked = [
    address, src, ...addressesIn(srcSet), ...addressesIn(webpSrcSet), photoAtWidth(address, 400), optimizeCloudinaryUrl(address),
    optimizeCloudinaryUrl(address, "f_auto,q_auto,c_limit,w_640"), // the register's tiles
    `${UPLOADS}c_fill,g_auto,ar_9:16,w_900/q_auto,f_auto/${photo}`, `${UPLOADS}c_limit,h_1600/q_auto,f_auto/${photo}` // the front page
  ];
  assert.equal(asked.length, 13);
  for (const one of asked) assert.equal(photoCopyName(one), photo, one);
}
assert.equal(photoCopyName(`${UPLOADS}v1/Ready Made/bag.jpg`), photoCopyName(`${UPLOADS}v1/Ready%20Made/bag.jpg`), "a browser writes a space its own way");
assert.equal(photoCopyName("https://images.weserv.nl/?url=res.cloudinary.com/k8ue88kp/image/upload/v1/a.jpg"), "v1/a.jpg", "an old address, by way of another site");

// ---- An edited photo is another picture ----
assert.equal(UPLOADS + photoCopyName(WHITE), WHITE, "a leather bag on white is a picture of its own");
for (const edit of ["e_background_removal,w_1000,f_webp,e_tint:82:4a1420", "c_fill,ar_16:9,w_960,e_blur:1600,q_auto:low,f_auto"]) {
  assert.notEqual(photoCopyName(`${UPLOADS}${edit}/${COVER}`), COVER, `${edit}: the photo itself would show something else`);
}

// ---- The shop's photos only ----
for (const other of ["", "/icon-512.png", "https://i.imgur.com/x.jpg", "blob:https://hookandchain.co/1", "https://hookandchain.co/photos/v1/a.jpg",
  "https://res.cloudinary.com/someone-else/image/upload/v1/a.jpg", "https://example.com/k8ue88kp/image/upload/v1/a.jpg", `See ${UPLOADS}${COVER}`]) {
  assert.equal(photoCopyName(other), "", other || "no address");
}

// ---- The photos on the shop's records, wherever they stand in them, and none made with AI ----
const RECORDS = [
  [{ name: "Navy", photoUrl: `${UPLOADS}v1/navy.jpg`, photos: [`${UPLOADS}f_auto,q_auto/v1/navy.jpg`, `${UPLOADS}v1/side.jpg`, "https://i.imgur.com/x.jpg"], stock: 1, note: null }],
  [{ name: "Chelsea", variationPhotos: { Mini: `${UPLOADS}v1/mini.jpg` }, imageUrl: `${UPLOADS}v1/Chelsea_Beige.jpg` }],
  { imageUrl: WHITE }
];
assert.deepEqual(photosIn(RECORDS), ["v1/navy.jpg", "v1/side.jpg", "v1/mini.jpg", photoCopyName(WHITE)]);
assert.deepEqual(photosIn([]), []);

// ---- The photos that the pages name themselves ----
const PAGE = 'a="https://res.cloudinary.com/k8ue88kp/image/upload",b=`${a}/c_fill,g_auto,w_${w}/q_auto/${c}`,c="v1789697571/IMG_2396.jpg",'
  + 'd=[{id:"v1789265005/IMG_2341",title:"Sam Clutch"}],e="https://res.cloudinary.com/k8ue88kp/image/upload/c_fill,w_1000,q_auto/v1789295753/IMG_2274_1.jpg",c2=c';
assert.deepEqual(photosNamedIn(PAGE), [COVER, "v1789265005/IMG_2341.jpg", "v1789295753/IMG_2274_1.jpg"]);
const pages = readdirSync("dist/assets").filter((file) => file.endsWith(".js")).map((file) => readFileSync(`dist/assets/${file}`, "utf8")).join("\n");
const named = photosNamedIn(pages);
for (const photo of [COVER, "v1789265005/IMG_2341.jpg", "v1789265003/IMG_2361.jpg", "v1789265101/IMG_2305_1.jpg", "v1789295753/IMG_2274_1.jpg"]) {
  assert.ok(named.includes(photo), `the front page and the About page show ${photo}`);
}
assert.deepEqual(named.filter((photo) => !/^v\d{10}\/[\w/-]+\.jpg$/.test(photo)), [], "each of them is a whole name");
assert.ok(pages.includes(`"${PHOTO_COPIES}"`), "the pages use the copies");

// ---- A copy of every photo, once ----
/** Cloudinary sends every photo, small to who can read that, other than the ones it is told to answer some other way. */
let asked: string[] = [];
let instead: Record<string, () => Response> = {};
const picture = (content: string | Buffer, type = "image/webp") => new Response(content, { headers: { "content-type": type } });
const cloudinary = (async (address: string, { headers }: any) => {
  asked.push(address);
  const other = Object.keys(instead).find((name) => address.endsWith(name));
  return other ? instead[other]() : picture(`${photoCopyName(address)} as a picture`, headers?.Accept === "image/webp" ? "image/webp" : "image/jpeg");
}) as unknown as typeof fetch;

const shop = memoryDb({ "materials/navy": { name: "Navy" } });
const names = () => shop.paths().filter((path) => path.startsWith("photoCopies/")).map((path) => decodeURIComponent(path.slice("photoCopies/".length)));
const contentOf = async (name: string) => {
  const copy = await readPhotoCopy(shop.db, name);
  return copy && [copy.type, Buffer.from(copy.data).toString()];
};
const keep = (...photos: string[]) => ((asked = []), keepPhotoCopies(shop.db, photos, cloudinary));

assert.deepEqual(await keep(COVER, "v1/navy.jpg", COVER, photoCopyName(WHITE)), [], "nothing went wrong");
assert.deepEqual(names(), [COVER, "v1/navy.jpg", photoCopyName(WHITE)].sort());
assert.deepEqual(await contentOf(COVER), ["image/webp", `${COVER} as a picture`]);
assert.equal(asked.length, 3, "a photo that is on two bags is asked for once");
assert.ok(asked.includes(photoAtWidth(UPLOADS + COVER, 1200)), "in a size that the pages use, not the camera's own");
assert.ok(asked.includes(WHITE), "a photo on white is never made again: that costs extra");
await keep(COVER, "v1/navy.jpg", photoCopyName(WHITE), "v1/new.jpg");
assert.deepEqual(asked, [photoAtWidth(`${UPLOADS}v1/new.jpg`, 1200)], "later only what is new");

// ---- One that can't be copied doesn't keep the others from it, and is tried again ----
const SHOWN = [COVER, "v1/navy.jpg", photoCopyName(WHITE), "v1/new.jpg"];
const TROUBLES: Record<string, () => Response> = {
  "v2/gone.jpg": () => new Response("", { status: 404 }),
  "v2/sorry.jpg": () => new Response("a picture that says sorry", { status: 404, headers: { "content-type": "image/png" } }),
  "v2/page.jpg": () => picture("<html>", "text/html"),
  "v2/script.jpg": () => picture("<svg>", "image/svg+xml"),
  "v2/empty.jpg": () => picture(""),
  "v2/huge.jpg": () => picture(Buffer.alloc(1_000_001)),
  "v2/silent.jpg": () => { throw new Error("no answer"); }
};
instead = TROUBLES;
const without = await keep(...SHOWN, ...Object.keys(TROUBLES), "v2/fine.jpg");
assert.equal(without.length, 7);
for (const [n, name] of Object.keys(TROUBLES).entries()) assert.ok(without[n].startsWith(`${name}: `), `${name} is named, with what was wrong: ${without[n]}`);
assert.deepEqual(names(), [...SHOWN, "v2/fine.jpg"].sort());
instead = {};
assert.deepEqual(await keep(...SHOWN, "v2/fine.jpg", "v2/silent.jpg"), []);
assert.deepEqual(await contentOf("v2/silent.jpg"), ["image/webp", "v2/silent.jpg as a picture"]);

// ---- The database refuses one: the others are kept ----
shop.refuseSaves(1);
assert.equal((await keep(...SHOWN, "v3/a.jpg", "v3/b.jpg")).length, 1);
shop.refuseSaves(false);
assert.equal(await contentOf("v3/a.jpg"), null);
assert.ok(await contentOf("v3/b.jpg"));

// ---- While Cloudinary is off the copies stay ----
instead = { jpg: () => new Response("", { status: 401 }) };
const before = names();
assert.deepEqual((await keep(...before, "v4/new.jpg")).length, 1);
assert.deepEqual(names(), before);
instead = {};

// ---- A photo that nobody is shown any more isn't kept ----
await keep(COVER);
assert.deepEqual(names(), [COVER]);
assert.deepEqual(shop.saved("materials/navy"), { name: "Navy" }, "nothing else goes with it");

// ---- When the copies can't be looked through, nothing changes ----
shop.refuseReads("photoCopies");
await assert.rejects(keep("v1/navy.jpg"));
shop.refuseReads(false);
assert.deepEqual([names(), asked], [[COVER], []]);

// ---- No copy, no database: null ----
for (const name of ["v1/none.jpg", "", "..", "a/b/../c"]) assert.equal(await readPhotoCopy(shop.db, name), null, `"${name}"`);
assert.equal(await readPhotoCopy(null, COVER), null);

// ---- The page puts the copy in the place of a photo that didn't come ----
/** A photo on a page, inside a <picture> with other sizes of it or by itself. */
const photoOn = (page: Record<string, string>, sources: string[] | null = null) => {
  const element = (own: Record<string, string>) => ({ ...own, removeAttribute(name: string) { delete (this as any)[name]; } });
  const lists = sources?.map((srcset) => element({ srcset }));
  const photo = { ...element(page), style: {}, closest: () => lists && { querySelectorAll: () => lists } };
  return { photo: photo as any, lists };
};
const { photo, lists } = photoOn({ src: photoAtWidth(UPLOADS + COVER, 800), srcset: "a 400w, b 800w" }, ["c 400w", "d 800w"]);
assert.equal(showOwnCopy(photo), true);
assert.equal(photo.src, `${PHOTO_COPIES}${COVER}`);
assert.deepEqual([photo.srcset, lists!.map((list: any) => list.srcset)], [undefined, [undefined, undefined]], "the other sizes would go before it");
const plain = photoOn({ src: UPLOADS + COVER }).photo;
assert.equal(showOwnCopy(plain) && plain.src, `${PHOTO_COPIES}${COVER}`, "a photo without other sizes");
assert.equal(plain.style.filter, undefined);
const backdrop = photoOn({ src: `${UPLOADS}c_fill,ar_16:9,w_960,e_blur:1600,q_auto:low,f_auto/${COVER}` }).photo;
assert.deepEqual([showOwnCopy(backdrop), backdrop.src, backdrop.style.filter], [true, `${PHOTO_COPIES}${COVER}`, "blur(1.7vw)"], "the front page's soft background");
for (const src of [`https://hookandchain.co${PHOTO_COPIES}${COVER}`, "https://hookandchain.co/icon-512.png", "https://i.imgur.com/x.jpg", ""]) {
  const { photo } = photoOn({ src, srcset: "a 400w" });
  assert.equal(showOwnCopy(photo), false, `${src || "no address"}: the page does what it does without a photo`);
  assert.deepEqual([photo.src, photo.srcset], [src, "a 400w"]);
}

// ---- It does so for every photo, before the photo's own part of the page hears that it didn't come ----
const heard: any = {};
showOwnCopies({ addEventListener: (type: string, listener: any, first: boolean) => Object.assign(heard, { type, listener, first }) } as any);
assert.deepEqual([heard.type, heard.first], ["error", true]);
const goesOn = (target: any) => {
  let on = true;
  heard.listener({ target, stopPropagation: () => { on = false; } });
  return on;
};
const missing = photoOn({ nodeName: "IMG", src: UPLOADS + COVER }).photo;
assert.equal(goesOn(missing), false, "the page isn't told while there is a copy to try");
assert.equal(missing.src, `${PHOTO_COPIES}${COVER}`);
missing.src = `https://hookandchain.co${missing.src}`; // as a browser gives it back
assert.equal(goesOn(missing), true, "without a copy it is");
for (const other of [{ nodeName: "SCRIPT", src: UPLOADS + COVER }, { location: "a mistake in the page itself" }, null]) assert.equal(goesOn(other), true);

// ---- The site makes the copies by itself, and sends them ----
const at = (name: string) => ({ imageUrl: UPLOADS + name });
const { base, tell, paths, stop } = await startStudioServer(Number(process.env.PHOTO_COPIES_PORT || 3977), {}, { "dist/assets/page.js": PAGE });
try {
  const seen = ["v1/navy.jpg", "v1/Ready%20Made/older.jpg", "v1/style.jpg", photoCopyName(WHITE), "v1/review.jpg", "v1/front.jpg", "v1/maker.jpg", ...photosNamedIn(PAGE)];
  await tell({ seed: {
    "materials/navy": { name: "Navy", ...at("v1/navy.jpg") }, "ready_made_items/older": { name: "Older", photos: [`${UPLOADS}v1/Ready Made/older.jpg`] },
    "recipes/sam": { name: "Sam Clutch", ...at("v1/style.jpg") }, "leatherPieces/tote": { name: "Tote", photos: [WHITE] },
    "reviews/r1": { approved: true, photoUrl: `${UPLOADS}v1/review.jpg` }, "settings/hero": at("v1/front.jpg"), "settings/story": { makerPhotoUrl: `${UPLOADS}v1/maker.jpg` },
    // Not for visitors
    "reviews/r2": { approved: false, photoUrl: `${UPLOADS}v1/waiting.jpg` }, "orders/o1": { customerName: "Ana", inspiration: [`${UPLOADS}v1/ana.jpg`] }
  } });
  const ask = (name: string) => fetch(`${base}${PHOTO_COPIES}${name}`);
  const copies = async (count: number) => {
    for (let tries = 0; (await paths("photoCopies")).length < count; tries++) {
      assert.ok(tries < 150, `the server made ${(await paths("photoCopies")).length} of ${count} copies`);
      await new Promise((soon) => setTimeout(soon, 100));
    }
  };
  await copies(seen.length);
  for (const name of seen) {
    const reply = await ask(name);
    assert.deepEqual([reply.status, reply.headers.get("content-type"), reply.headers.get("cache-control")], [200, "image/webp", "public, max-age=86400"], name);
    assert.match(await reply.text(), /^A picture of \/k8ue88kp\/image\/upload\//, name);
  }
  for (const name of ["v1/waiting.jpg", "v1/ana.jpg", "v1/none.jpg", ""]) {
    const reply = await ask(name);
    assert.deepEqual([reply.status, await reply.text(), reply.headers.get("cache-control")], [404, "", "no-store"], `"${name}" has no copy, and gets no page of the shop either`);
  }
  assert.equal((await paths("photoCopies")).length, seen.length);
  // A bag that is added later has its copy within the hour
  await tell({ put: { "materials/new": { name: "New", ...at("v1/new.jpg") } }, hour: true });
  await copies(seen.length + 1);
  assert.equal((await ask("v1/new.jpg")).status, 200);
} finally {
  stop();
}
console.log("Photo copy checks passed.");
