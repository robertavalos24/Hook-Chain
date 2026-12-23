/**
 * What the shop writes on the Square payments it takes itself. Each one is saved, taken off the shelf and
 * emailed about where it is taken, so when Square sends word of it there is nothing left to do.
 * Pay links aren't here: only Square knows when one is paid.
 */
export const SQUARE_NOTE = {
  typedCard: "Hook & Chain POS Sale:",
  squareApp: "Hook & Chain Pop-up:",
  readyMade: "Hook & Chain ready-made:",
  madeAgain: "Hook & Chain made again:",
  custom: "Hook & Chain Bespoke Commission:",
  wallet: "Hook & Chain Digital Wallet:"
} as const;

/** Whether the shop took this payment itself, by the note on it. */
export function shopsOwnNote(note: unknown): boolean {
  const text = String(note ?? "");
  return Object.values(SQUARE_NOTE).some((start) => text.startsWith(start));
}
