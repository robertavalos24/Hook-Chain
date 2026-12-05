/**
 * Stock and lifecycle checks shared by the studio desk and the register.
 * A zero Current_Stock placeholder must not hide a positive `stock` count.
 */

function numericStock(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return Math.floor(value);
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = parseInt(value.replace(/[^0-9-]/g, ""), 10);
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }
  return null;
}

export function readyMadePieceStock(record: any): number {
  if (!record || typeof record !== "object") return 0;
  const fields = [
    record.stock,
    record.Current_Stock,
    record.current_stock,
    record.quantity,
    record.CurrentStock
  ];
  let sawZero = false;
  for (const value of fields) {
    const amount = numericStock(value);
    if (amount === null) continue;
    if (amount > 0) return amount;
    sawZero = true;
  }
  return sawZero ? 0 : 0;
}

export function isDonatedReadyMadePiece(record: any): boolean {
  if (!record) return false;
  const status = String(record.status || "").trim().toLowerCase();
  if (record.isDonated === true || status === "donated" || status.includes("donat")) return true;
  if (record.donationCleared === true) return false;
  return false;
}

export function isPhasedOutReadyMadePiece(record: any): boolean {
  if (!record || isDonatedReadyMadePiece(record)) return false;
  const status = String(record.status || "").trim();
  return Boolean(
    record.phasedOut === true ||
    record.isPhasedOut === true ||
    status === "Phased Out" ||
    status === "Archived" ||
    readyMadePieceStock(record) <= 0
  );
}
