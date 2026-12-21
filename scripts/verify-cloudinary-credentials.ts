import assert from "node:assert/strict";
import crypto from "node:crypto";
import { cleanCredentialValue, describeCredentialProblems, getCloudinaryCredentials, parseCloudinaryUrl, signCloudinaryParams } from "../server/cloudinaryCredentials";

// Signature matches Cloudinary's documented example.
assert.equal(
  signCloudinaryParams({ eager: "w_400,h_300,c_pad|w_260,h_200,c_crop", public_id: "sample_image", timestamp: 1315060510 }, "abcd"),
  "bfd09f95f331f558cbd1320e67aa8d488770583e"
);
// Same string the server used before (folder + timestamp).
assert.equal(signCloudinaryParams({ timestamp: 1797830457, folder: "hook-chain/leather" }, "s3cret"),
  crypto.createHash("sha1").update("folder=hook-chain/leather&timestamp=1797830457s3cret").digest("hex"));

const SECRET = "Abcdefghijklmnopqrstuvwxy_-"; // 27 chars, made up
const KEY = "123456789012345";

// Copy-and-paste extras are removed.
assert.equal(cleanCredentialValue(`  "${SECRET}"\n`), SECRET);
assert.equal(cleanCredentialValue(`CLOUDINARY_API_SECRET=${SECRET}`, "CLOUDINARY_API_SECRET"), SECRET);
assert.equal(cleanCredentialValue(`\uFEFF${SECRET}\u200B`), SECRET);

// CLOUDINARY_URL, alone or pasted into the secret, or with its "CLOUDINARY_URL=" prefix.
const url = `cloudinary://${KEY}:${SECRET}@k8ue88kp`;
assert.deepEqual(parseCloudinaryUrl(`CLOUDINARY_URL=${url}`), { apiKey: KEY, apiSecret: SECRET, cloudName: "k8ue88kp" });
assert.equal(getCloudinaryCredentials({ CLOUDINARY_URL: url })?.source, "CLOUDINARY_URL");
assert.equal(getCloudinaryCredentials({ CLOUDINARY_API_KEY: "999", CLOUDINARY_API_SECRET: url })?.apiKey, KEY);

// Separate variables, cloud name defaults.
const sep = getCloudinaryCredentials({ CLOUDINARY_API_KEY: ` ${KEY} `, CLOUDINARY_API_SECRET: SECRET });
assert.deepEqual(sep, { apiKey: KEY, apiSecret: SECRET, cloudName: "k8ue88kp", source: "separate" });
assert.equal(getCloudinaryCredentials({ CLOUDINARY_API_KEY: KEY }), null);

// Clues describe the shape only, never the value.
const clue = (key: string, secret: string) => describeCredentialProblems({ apiKey: key, apiSecret: secret, cloudName: "k8ue88kp", source: "separate" }).join(" ");
assert.match(clue(KEY, KEY), /same as the API key/);
assert.match(clue(KEY, "537924545888261"), /all digits/);
assert.match(clue(KEY, "k8ue88kp"), /cloud name/);
assert.match(clue(KEY, "abc def"), /space/);
assert.match(clue(KEY, SECRET.slice(0, 20)), /20 characters/);
assert.match(clue(KEY, SECRET), /different rows/);
for (const s of [SECRET, "abc def", "537924545888261"]) assert.ok(!clue(KEY, s).includes(s) || s === "k8ue88kp");
assert.ok(!clue(KEY, SECRET).includes(KEY));

console.log("cloudinary credentials: all checks passed");
