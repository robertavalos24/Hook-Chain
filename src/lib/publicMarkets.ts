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

/**
 * When a market is, as the studio's own list shows it: over, on now, or still to come.
 * The date decides, by the same rule the public page uses, so the two never disagree.
 * A market marked as done is past whatever its date; with no date, only "active" means on now.
 */
export function marketTiming(m: any, today: string = dallasToday()): "past" | "now" | "upcoming" {
  const status = String(m?.status || "");
  if (/past|completed|cancel/i.test(status)) return "past";
  const { start, end } = marketDays(m);
  if (!start) return /active/i.test(status) ? "now" : "upcoming";
  if (end < today) return "past";
  return start <= today ? "now" : "upcoming";
}

/**
 * A market's dates in words for the studio's own list: as on the public page, with the
 * year added when the market is not in this year. "" when the market has no usable date.
 */
export function formatStudioMarketDates(m: any, today: string = dallasToday()): string {
  const { start: startDate, end: endDate } = marketDays(m);
  if (!startDate) return "";
  const words = formatMarketDates({ startDate, endDate });
  const year = endDate.slice(0, 4);
  return year === today.slice(0, 4) ? words : `${words}, ${year}`;
}

/** A market's first and last day, or "" when it has no usable date. An end before the start is ignored. */
function marketDays(m: any): { start: string; end: string } {
  const start = DATE_RE.test(String(m?.startDate || "")) ? String(m.startDate) : "";
  if (!start) return { start: "", end: "" };
  const endRaw = DATE_RE.test(String(m?.endDate || "")) ? String(m.endDate) : "";
  return { start, end: endRaw && endRaw >= start ? endRaw : start };
}

/** Opening hours for the studio's own list. A missing time is never filled in with a made-up one. */
export function formatStudioMarketTimes(m: any): string {
  const start = String(m?.startTime || "").trim();
  const end = String(m?.endTime || "").trim();
  if (start && end) return `${start} to ${end}`;
  if (start) return `From ${start}`;
  if (end) return `Until ${end}`;
  return "";
}

/**
 * The studio's list in a useful order: what is on now, then what is next (soonest first, markets
 * with no date last), then what is over (the latest first). The list that was given is not changed.
 */
export function sortStudioMarkets<T>(markets: T[], today: string = dallasToday()): T[] {
  const rank = { now: 0, upcoming: 1, past: 2 } as const;
  const byName = (a: any, b: any) => String(a?.name || "").localeCompare(String(b?.name || ""));
  return [...(Array.isArray(markets) ? markets : [])].sort((a: any, b: any) => {
    const ta = marketTiming(a, today);
    const tb = marketTiming(b, today);
    if (ta !== tb) return rank[ta] - rank[tb];
    const da = marketDays(a).start;
    const db = marketDays(b).start;
    if (ta === "past") return db.localeCompare(da) || byName(a, b);
    if (!da !== !db) return da ? -1 : 1;
    return da.localeCompare(db) || byName(a, b);
  });
}

/**
 * Whether the public "Find us" page lists a market, and when it does not, why:
 * it is over, it was hidden on purpose, or it has no date yet.
 */
export function marketWebsiteState(m: any, today: string = dallasToday()): "listed" | "hidden" | "no-date" | "over" {
  if (marketTiming(m, today) === "past") return "over";
  if (m?.hideFromSite === true) return "hidden";
  if (!marketDays(m).start) return "no-date";
  return "listed";
}

/**
 * The market the register starts on: the one that was asked for (the register was opened from its
 * card), else today's, else the next one coming up, else the one that finished last.
 */
export function pickRegisterMarket<T>(markets: T[], today: string = dallasToday(), wanted?: string | null): T | null {
  const list = Array.isArray(markets) ? markets : [];
  if (wanted) {
    const asked = list.find((m: any) => String(m?.id) === String(wanted));
    if (asked) return asked;
  }
  return sortStudioMarkets(list, today)[0] || null;
}
