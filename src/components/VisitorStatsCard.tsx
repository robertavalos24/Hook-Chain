import React, { useEffect, useMemo, useState } from "react";
import { BarChart3 } from "lucide-react";
import { getAdminAuthHeaders } from "./OrderPaymentActions";
import { readReply } from "../lib/studioSave";

type DayRow = {
  day: string;
  visits: number;
  pageViews: number;
  productViews: number;
  checkoutsOpened: number;
  purchases: number;
  sources: Record<string, number>;
  pages: Record<string, number>;
};

type StatsResponse = { days: DayRow[]; topProducts: Array<{ id: string; name: string; views: number }> };

const SOURCE_LABELS: Record<string, string> = {
  direct: "Typed in or bookmarked",
  instagram: "Instagram",
  tiktok: "TikTok",
  facebook: "Facebook",
  google: "Google",
  other_search: "Other search engines",
  etsy: "Etsy",
  pinterest: "Pinterest",
  other: "Other websites"
};

const BAR_COLOR = "#7A5D33";
const RANGE_OPTIONS = [7, 30] as const;

function formatCount(n: number) {
  return n >= 10000 ? `${(n / 1000).toFixed(1)}K` : n.toLocaleString();
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

function formatDay(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

/**
 * Anonymous visitor counts for the Studio Overview: how many people came,
 * where from, what they looked at and how many bought.
 */
export default function VisitorStatsCard() {
  const [range, setRange] = useState<(typeof RANGE_OPTIONS)[number]>(7);
  const [data, setData] = useState<StatsResponse | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoadFailed(false);
    void readReply(fetch("/api/admin/site-stats?days=30", { headers: getAdminAuthHeaders() })).then((answer) => {
      if (cancelled) return;
      if (answer.ok && Array.isArray(answer.body.days)) setData(answer.body as StatsResponse);
      else setLoadFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const days = useMemo(() => (data?.days || []).slice(-range), [data, range]);

  const totals = useMemo(() => {
    const t = { visits: 0, productViews: 0, checkoutsOpened: 0, purchases: 0 };
    const sources: Record<string, number> = {};
    for (const d of days) {
      t.visits += d.visits;
      t.productViews += d.productViews;
      t.checkoutsOpened += d.checkoutsOpened;
      t.purchases += d.purchases;
      for (const [k, v] of Object.entries(d.sources || {})) sources[k] = (sources[k] || 0) + Number(v || 0);
    }
    const sourceList = Object.entries(sources).sort((a, b) => b[1] - a[1]).slice(0, 5);
    return { ...t, sourceList };
  }, [days]);

  const maxVisits = Math.max(1, ...days.map((d) => d.visits));
  const yTop = maxVisits <= 5 ? 5 : Math.ceil(maxVisits / 5) * 5;

  return (
    <section aria-labelledby="visitor-stats-heading" data-testid="visitor-stats-card" className="@container bg-white rounded-2xl border border-stone-200/70 overflow-hidden">
      <div className="px-5 sm:px-6 py-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 id="visitor-stats-heading" className="font-serif font-bold text-base text-[#1C1917] flex items-center gap-2">
          <BarChart3 size={18} className="text-[#7A5D33]" />
          Website visitors
        </h2>
        <div role="group" aria-label="Date range" className="flex rounded-lg border border-stone-200 overflow-hidden text-xs">
          {RANGE_OPTIONS.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={range === r}
              onClick={() => setRange(r)}
              className={`px-3 min-h-[36px] cursor-pointer ${range === r ? "bg-[#1C1917] text-white" : "bg-white text-stone-700 hover:bg-stone-50"}`}
            >
              Last {r} days
            </button>
          ))}
        </div>
      </div>

      {loadFailed ? (
        <div className="px-6 py-4 text-sm text-stone-600 flex flex-wrap items-center gap-x-4" role="alert">
          <p>Your visitor numbers couldn’t be loaded. Check your connection and try again.</p>
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className="min-h-[44px] underline text-[#7A5D33] cursor-pointer">Try again</button>
        </div>
      ) : !data ? (
        <p className="px-6 py-6 text-sm text-stone-500">Loading visitor numbers…</p>
      ) : (
        <div className="p-5 sm:p-6 space-y-6">
          <dl className="grid grid-cols-2 @min-[32rem]:grid-cols-4 gap-4">
            {[
              { label: "Visits", value: totals.visits },
              { label: "Bag page views", value: totals.productViews },
              { label: "Checkouts started", value: totals.checkoutsOpened },
              { label: "Purchases", value: totals.purchases }
            ].map((tile) => (
              <div key={tile.label}>
                <dt className="text-xs text-stone-500">{tile.label}</dt>
                <dd className="text-2xl font-semibold text-[#1C1917] tabular-nums">{formatCount(tile.value)}</dd>
              </div>
            ))}
          </dl>

          <div>
            <p className="text-xs text-stone-500 mb-2">Visits per day</p>
            <div className="relative h-28 flex items-stretch gap-2">
              <div className="flex flex-col justify-between text-[11px] text-stone-400 tabular-nums w-6 text-right shrink-0">
                <span>{yTop}</span>
                <span>0</span>
              </div>
              <div className="relative flex-1 border-b border-stone-200" onMouseLeave={() => setHovered(null)}>
                <div className="absolute inset-x-0 top-0 border-t border-stone-100" aria-hidden />
                <div className="absolute inset-0 flex items-end" style={{ gap: 2 }}>
                  {days.map((d, i) => (
                    <button
                      key={d.day}
                      type="button"
                      aria-label={`${formatDay(d.day)}: ${plural(d.visits, 'visit')}`}
                      onMouseEnter={() => setHovered(i)}
                      onFocus={() => setHovered(i)}
                      onBlur={() => setHovered(null)}
                      className="relative flex-1 h-full flex items-end justify-center cursor-default focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7A5D33]"
                    >
                      <span
                        className="block w-full rounded-t-[4px]"
                        style={{
                          maxWidth: 24,
                          height: `${(d.visits / yTop) * 100}%`,
                          minHeight: d.visits > 0 ? 2 : 0,
                          background: BAR_COLOR,
                          opacity: hovered === null || hovered === i ? 1 : 0.45
                        }}
                      />
                    </button>
                  ))}
                </div>
                {hovered !== null && days[hovered] && (
                  <div
                    role="status"
                    className="absolute -top-2 z-10 -translate-y-full -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#1C1917] text-white text-xs px-2.5 py-1.5 shadow-lg pointer-events-none"
                    style={{ left: `${((hovered + 0.5) / days.length) * 100}%` }}
                  >
                    <span className="block text-white/70">{formatDay(days[hovered].day)}</span>
                    {plural(days[hovered].visits, 'visit')}, {plural(days[hovered].productViews, 'bag view')}, {plural(days[hovered].purchases, 'purchase')}
                  </div>
                )}
              </div>
            </div>
            <div className="flex justify-between text-[11px] text-stone-400 mt-1 pl-8">
              <span>{days[0] ? formatDay(days[0].day) : ""}</span>
              <span>Today</span>
            </div>
          </div>

          <div className="grid grid-cols-1 @min-[27rem]:grid-cols-2 gap-6">
            <div>
              <h3 className="text-xs text-stone-500 mb-2">Where visitors came from</h3>
              {totals.sourceList.length === 0 ? (
                <p className="text-sm text-stone-500">No visits counted yet.</p>
              ) : (
                <ul className="space-y-1.5 text-sm">
                  {totals.sourceList.map(([key, n]) => (
                    <li key={key} className="flex justify-between gap-3">
                      <span className="text-stone-700">{SOURCE_LABELS[key] || key}</span>
                      <span className="tabular-nums text-[#1C1917] font-medium">{n}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className="text-xs text-stone-500 mb-2">Most viewed bags (last 30 days)</h3>
              {data.topProducts.length === 0 ? (
                <p className="text-sm text-stone-500">No bag views counted yet.</p>
              ) : (
                <ul className="space-y-1.5 text-sm">
                  {data.topProducts.map((p) => (
                    <li key={p.id} className="flex justify-between gap-3">
                      <span className="text-stone-700 truncate">{p.name}</span>
                      <span className="tabular-nums text-[#1C1917] font-medium">{p.views}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <details className="text-sm">
            <summary className="cursor-pointer text-xs text-stone-500 hover:text-stone-700">Show daily numbers as a table</summary>
            <table className="mt-3 w-full text-xs tabular-nums">
              <thead>
                <tr className="text-stone-500 text-left">
                  <th className="py-1 font-medium">Day</th>
                  <th className="py-1 font-medium text-right">Visits</th>
                  <th className="py-1 font-medium text-right">Page views</th>
                  <th className="py-1 font-medium text-right">Bag views</th>
                  <th className="py-1 font-medium text-right">Checkouts</th>
                  <th className="py-1 font-medium text-right">Purchases</th>
                </tr>
              </thead>
              <tbody>
                {[...days].reverse().map((d) => (
                  <tr key={d.day} className="border-t border-stone-100 text-stone-700">
                    <td className="py-1">{formatDay(d.day)}</td>
                    <td className="py-1 text-right">{d.visits}</td>
                    <td className="py-1 text-right">{d.pageViews}</td>
                    <td className="py-1 text-right">{d.productViews}</td>
                    <td className="py-1 text-right">{d.checkoutsOpened}</td>
                    <td className="py-1 text-right">{d.purchases}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>

          <p className="text-[11px] text-stone-400">
            Counted without cookies or personal details. Your own visits while signed in to the studio aren’t counted.
          </p>
        </div>
      )}
    </section>
  );
}
