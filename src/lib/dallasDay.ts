/**
 * Days in the studio. The records keep the moment something happened on the clock every computer shares, and in the
 * evening that clock is already a day ahead of Dallas. A moment belongs to the day it was in Dallas. A day without a
 * time, typed by hand or picked in a date box, stays that day.
 */
const inDallas = (language: string, parts: Intl.DateTimeFormatOptions) => {
  const written = new Intl.DateTimeFormat(language, { timeZone: "America/Chicago", ...parts });
  return (said: unknown): string => {
    const at = momentOf(said);
    return Number.isNaN(at) ? "" : written.format(at);
  };
};

/** When it was, or NaN when it doesn't say. A day without a time counts as its noon, which is that day in Dallas too. */
export function momentOf(said: unknown): number {
  const at = new Date((said as any) || NaN).getTime();
  return typeof said === "string" && !said.includes(":") ? at + 12 * 3600_000 : at;
}

/** "2026-12-22", or "" when it doesn't say. */
export const dallasDay = inDallas("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" });

export const dallasToday = (): string => dallasDay(Date.now());

/** When an order was placed or an entry in the books put down, as a number to compare; 0 when nothing says. */
export function placedTime(record: any): number {
  for (const said of [record?.createdAt, record?.date, record?.orderDate, record?.timestamp]) if (momentOf(said) > 0) return momentOf(said);
  // Older ones only carry the moment inside their number.
  const time = Number(String(record?.id || record?.orderId || "").match(/\d{12,14}/)?.[0]);
  return time > 1_500_000_000_000 ? time : 0;
}

/** The day an order or an entry in the books belongs to: the one typed for it, or else the one it was put down. */
export const dayOf = (record: any): string => dallasDay(record?.date) || dallasDay(placedTime(record));

/** The day so many days later, or earlier. */
export const dayAfter = (day: string, days: number): string => dallasDay(momentOf(day) + days * 24 * 3600_000);

/** How many days ago a day was: 0 for today, for a day still to come and for no day at all. */
export const daysSince = (day: string): number => Math.max(0, Math.round((momentOf(dallasToday()) - momentOf(day)) / (24 * 3600_000))) || 0;

/** "today", "yesterday" or "12 days ago"; nothing for no day at all. */
export function daysAgo(day: string): string {
  if (!day) return "";
  const days = daysSince(day);
  return days > 1 ? `${days} days ago` : days ? "yesterday" : "today";
}

/** "Dec 22, 2026" */
export const dayInWords = inDallas("en-US", { month: "short", day: "numeric", year: "numeric" });

/** "Dec 22, 2026, 9:15 PM" */
export const timeInWords = inDallas("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
