import crypto from "crypto";

/**
 * Reads the Cloudinary credentials from the environment (Cloud Run variables or secrets),
 * forgiving the usual copy-and-paste extras, and explains — without ever revealing a value —
 * what looks wrong when Cloudinary rejects them.
 *
 * Accepted:
 *   CLOUDINARY_URL = cloudinary://<api_key>:<api_secret>@<cloud_name>   (Cloudinary's "API environment variable")
 *   or CLOUDINARY_API_KEY + CLOUDINARY_API_SECRET (+ optional CLOUDINARY_CLOUD_NAME)
 */

export const DEFAULT_CLOUD_NAME = "k8ue88kp";

export interface CloudinaryCredentials {
  apiKey: string;
  apiSecret: string;
  cloudName: string;
  source: "CLOUDINARY_URL" | "separate";
}

type Env = Record<string, string | undefined>;

/** Strips invisible characters, surrounding quotes, and a pasted "NAME=" prefix. */
export function cleanCredentialValue(raw: unknown, name?: string): string {
  let v = String(raw ?? "");
  v = v.replace(/[\u200B-\u200D\u2060\uFEFF]/g, "").replace(/\u00A0/g, " ").trim();
  if (name) {
    const prefix = new RegExp(`^(export\\s+)?${name}\\s*[=:]\\s*`, "i");
    v = v.replace(prefix, "");
  }
  v = v.trim();
  if (v.length >= 2 && ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))) {
    v = v.slice(1, -1).trim();
  }
  return v;
}

/** Parses "cloudinary://key:secret@cloud" (optionally prefixed with "CLOUDINARY_URL="). */
export function parseCloudinaryUrl(raw: unknown): Omit<CloudinaryCredentials, "source"> | null {
  const v = cleanCredentialValue(raw, "CLOUDINARY_URL");
  const m = v.match(/^cloudinary:\/\/([^:@\s]+):([^@\s]+)@([A-Za-z0-9_-]+)\/?$/);
  if (!m) return null;
  return { apiKey: m[1], apiSecret: m[2], cloudName: m[3] };
}

export function getCloudinaryCredentials(env: Env = process.env): CloudinaryCredentials | null {
  const fromUrl = parseCloudinaryUrl(env.CLOUDINARY_URL);
  if (fromUrl) return { ...fromUrl, source: "CLOUDINARY_URL" };

  const rawSecret = env.CLOUDINARY_API_SECRET;
  // Someone may have pasted the whole cloudinary:// line into the secret.
  const secretAsUrl = parseCloudinaryUrl(rawSecret);
  if (secretAsUrl) return { ...secretAsUrl, source: "CLOUDINARY_URL" };

  const apiKey = cleanCredentialValue(env.CLOUDINARY_API_KEY, "CLOUDINARY_API_KEY");
  const apiSecret = cleanCredentialValue(rawSecret, "CLOUDINARY_API_SECRET");
  const cloudName = cleanCredentialValue(env.CLOUDINARY_CLOUD_NAME, "CLOUDINARY_CLOUD_NAME") || DEFAULT_CLOUD_NAME;
  if (!apiKey || !apiSecret) return null;
  return { apiKey, apiSecret, cloudName, source: "separate" };
}

export function cloudinaryConfigured(env: Env = process.env): boolean {
  return getCloudinaryCredentials(env) !== null;
}

/** Cloudinary upload signature: params sorted by name, joined as a=b&c=d, secret appended, SHA-1. */
export function signCloudinaryParams(params: Record<string, string | number>, apiSecret: string): string {
  const toSign = Object.keys(params)
    .filter((k) => params[k] !== "" && params[k] !== undefined && params[k] !== null)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return crypto.createHash("sha1").update(toSign + apiSecret).digest("hex");
}

/**
 * Plain-language clues about a key/secret that Cloudinary rejected. Never includes the values,
 * only their shape (length, digits, spaces), so it's safe to log and to show in the admin.
 */
export function describeCredentialProblems(creds: CloudinaryCredentials | null): string[] {
  if (!creds) return ["No Cloudinary key and secret are set on the server."];
  const clues: string[] = [];
  const { apiKey, apiSecret, cloudName } = creds;
  if (!/^\d{10,20}$/.test(apiKey)) {
    clues.push(`The API key should be all digits (usually 15); it is ${apiKey.length} characters${/\D/.test(apiKey) ? " and contains letters or symbols" : ""}.`);
  }
  if (apiSecret === apiKey) clues.push("The API secret is the same as the API key — paste the API Secret instead.");
  else if (/^\d+$/.test(apiSecret)) clues.push("The API secret is all digits, so it looks like an API key — paste the API Secret instead.");
  if (apiSecret === cloudName || apiSecret === DEFAULT_CLOUD_NAME) clues.push("The API secret is the cloud name — paste the API Secret instead.");
  if (/\s/.test(apiSecret)) clues.push("The API secret contains a space or line break.");
  if (/["'<>]/.test(apiSecret)) clues.push("The API secret contains quote marks or brackets.");
  if (!/^[A-Za-z0-9_-]+$/.test(apiSecret)) clues.push("The API secret contains characters a Cloudinary secret doesn't have.");
  if (apiSecret.length !== 27) clues.push(`The API secret is ${apiSecret.length} characters; Cloudinary secrets are usually 27.`);
  if (!clues.length) {
    clues.push("The key and secret look well-formed, so they are probably from different rows in Cloudinary (Settings → API Keys), or the secret was regenerated after it was saved.");
  }
  return clues;
}
