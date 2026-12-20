/**
 * Markets shown on the public "Find us" page: upcoming or on now, not hidden,
 * soonest first. Only the public details leave the studio (no booth fees or notes).
 */
export interface PublicMarket {
  id: string;
  name: string;
  location: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Today's date in Dallas as "YYYY-MM-DD". */
export function dallasToday(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return parts;
}

export function toPublicMarkets(markets: any[], today: string = dallasToday()): PublicMarket[] {
  return (markets || [])
    .filter((m) => m && m.name && m.hideFromSite !== true)
    .filter((m) => !/past|completed|cancel/i.test(String(m.status || "")))
    .map((m) => {
      const startDate = DATE_RE.test(String(m.startDate || "")) ? String(m.startDate) : "";
      const endRaw = DATE_RE.test(String(m.endDate || "")) ? String(m.endDate) : "";
      return {
        id: String(m.id || ""),
        name: String(m.name).trim(),
        location: String(m.venueAddress || m.location || "").trim(),
        startDate,
        endDate: endRaw && endRaw >= startDate ? endRaw : startDate,
        startTime: String(m.startTime || "").trim(),
        endTime: String(m.endTime || "").trim()
      };
    })
    .filter((m) => m.startDate && m.endDate >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .slice(0, 24);
}

function localDate(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** "Saturday, January 10", or "Sat to Sun, December 20 to 21" for a market over several days. */
export function formatMarketDates(m: Pick<PublicMarket, "startDate" | "endDate">): string {
  const start = localDate(m.startDate);
  if (!m.endDate || m.endDate === m.startDate) {
    return start.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  }
  const end = localDate(m.endDate);
  const wk = (d: Date) => d.toLocaleDateString("en-US", { weekday: "short" });
  const month = (d: Date) => d.toLocaleDateString("en-US", { month: "long" });
  if (start.getMonth() === end.getMonth()) {
    return `${wk(start)} to ${wk(end)}, ${month(start)} ${start.getDate()} to ${end.getDate()}`;
  }
  return `${wk(start)}, ${month(start)} ${start.getDate()} to ${wk(end)}, ${month(end)} ${end.getDate()}`;
}

export function formatMarketTimes(m: Pick<PublicMarket, "startTime" | "endTime">): string {
  if (m.startTime && m.endTime) return `${m.startTime} to ${m.endTime}`;
  return m.startTime || m.endTime || "";
}

export function mapsLink(location: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`;
}
