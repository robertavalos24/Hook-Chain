/**
 * What the register keeps on this device. When the browser won't store it, because its room is used up, say, it is
 * kept for as long as the page is open.
 */
const whileOpen = new Map<string, string>();

export function readStored(key: string): string | null {
  try {
    return whileOpen.get(key) ?? window.localStorage.getItem(key);
  } catch (_) {
    return null;
  }
}

export function writeStored(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
    whileOpen.delete(key);
  } catch (_) {
    whileOpen.set(key, value);
  }
}

export function clearStored(key: string): void {
  whileOpen.delete(key);
  try {
    window.localStorage.removeItem(key);
  } catch (_) {}
}
