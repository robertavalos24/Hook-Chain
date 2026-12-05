export const STUDIO_INSTAGRAM_URL = "https://www.instagram.com/hook_an_chain";
export const STUDIO_INSTAGRAM_HANDLE = "@hook_an_chain";
export const STUDIO_TIKTOK_URL = "https://www.tiktok.com/@hookandchain2";
export const STUDIO_TIKTOK_HANDLE = "@hookandchain2";
export const STUDIO_ETSY_URL = "https://www.etsy.com/shop/HookandChainStudio";

function instagramHandleFrom(value: string): string {
  return String(value || "")
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .replace(/\/.*$/, "")
    .replace(/^@/, "");
}

export function normalizeInstagramUrl(raw?: string): string {
  const value = String(raw || "").trim();
  const handle = instagramHandleFrom(value);
  if (!handle || handle.toLowerCase() === "hook_an_chain" || handle.toLowerCase() === "hookandchain") {
    return STUDIO_INSTAGRAM_URL;
  }
  if (/^https?:\/\//i.test(value)) return value;
  return `https://www.instagram.com/${handle}`;
}

export function normalizeInstagramHandle(raw?: string): string {
  const value = String(raw || "").trim();
  const bare = value.replace(/^@/, "");
  if (!bare || bare.toLowerCase() === "hook_an_chain" || bare.toLowerCase() === "hookandchain") {
    return STUDIO_INSTAGRAM_HANDLE;
  }
  return value.startsWith("@") ? value : `@${bare}`;
}
