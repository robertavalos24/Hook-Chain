import React, { useMemo, useState } from 'react';
import { Download, FileBarChart, Printer } from 'lucide-react';
import { MATERIAL_LABEL, type MaterialFilter, type SaleMaterial } from '../lib/saleMaterial';
import MaterialSwitch from './MaterialSwitch';
import { buildMonthReport, downloadCsv, monthLabel, reportMonths, toCsv, type SaleChannel } from '../lib/studioReports';

const money = (n: number) => `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const CHANNELS: SaleChannel[] = ['Custom orders', 'Ready-made online', 'In person'];

/** A month at a glance: money collected, what sold, who bought, and a spreadsheet for taxes. */
export default function SalesReport({ orders }: { orders: any[] }) {
  const months = useMemo(() => reportMonths(orders), [orders]);
  const [key, setKey] = useState(months[0]);
  const [material, setMaterial] = useState<MaterialFilter>('all');
  const report = useMemo(() => buildMonthReport(orders, key, material), [orders, key, material]);
  const prevKey = months[months.indexOf(key) + 1];
  const prev = useMemo(() => (prevKey ? buildMonthReport(orders, prevKey, material) : null), [orders, prevKey, material]);
  const change = prev && prev.collected > 0 ? Math.round(((report.collected - prev.collected) / prev.collected) * 100) : null;
  const maxChannel = Math.max(1, ...CHANNELS.map((c) => report.byChannel[c]));

  const exportCsv = () => {
    const csv = toCsv(
      ['Date', 'Customer', 'Bag', 'Type', 'Sold through', 'Payment method', 'Payment type', 'Amount (USD)', 'Order'],
      report.rows.map((r) => [r.date, r.customer, r.bag, MATERIAL_LABEL[r.material], r.channel, r.method, r.type, r.amount.toFixed(2), r.orderId])
    );
    downloadCsv(`hook-and-chain-sales-${key}${material === 'all' ? '' : `-${material}`}.csv`, csv);
  };

  return (
    <section aria-labelledby="sales-report-heading" data-testid="sales-report" className="bg-white rounded-2xl border border-stone-200/70 overflow-hidden print:border-0">
      <div className="px-5 sm:px-6 py-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-3">
        <h2 id="sales-report-heading" className="font-serif text-base text-[#1C1917] flex items-center gap-2">
          <FileBarChart size={18} className="text-[#7A5D33]" />
          Monthly sales report
        </h2>
        <div className="flex items-center gap-2 print:hidden">
          <label className="sr-only" htmlFor="report-month">Month</label>
          <select
            id="report-month"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            className="min-h-[44px] px-3 border border-stone-300 rounded-md bg-white text-sm"
            data-testid="report-month-select"
          >
            {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
          </select>
          <button type="button" onClick={exportCsv} className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white text-sm hover:bg-stone-50 cursor-pointer" data-testid="report-download-csv">
            <Download size={15} /> <span className="hidden sm:inline">Spreadsheet</span>
          </button>
          <button type="button" onClick={() => window.print()} className="min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center gap-1.5 rounded-md border border-stone-300 bg-white text-sm hover:bg-stone-50 cursor-pointer" aria-label="Print report">
            <Printer size={15} />
          </button>
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-7">
        <MaterialSwitch value={material} onChange={setMaterial} testId="report-type" label="Show sales of" />
        <dl className="grid grid-cols-2 lg:grid-cols-4 gap-5">
          <div>
            <dt className="text-xs text-stone-500">Money collected</dt>
            <dd className="text-2xl font-semibold text-[#1C1917] tabular-nums">{money(report.collected)}</dd>
            {change !== null && (
              <dd className="text-xs text-stone-500 mt-0.5">{change >= 0 ? '▲' : '▼'} {Math.abs(change)}% vs {monthLabel(prevKey!).split(' ')[0]}</dd>
            )}
          </div>
          <div>
            <dt className="text-xs text-stone-500">Orders placed</dt>
            <dd className="text-2xl font-semibold text-[#1C1917] tabular-nums">{report.ordersPlaced}</dd>
            <dd className="text-xs text-stone-500 mt-0.5">worth {money(report.orderValue)}</dd>
          </div>
          <div>
            <dt className="text-xs text-stone-500">Average order</dt>
            <dd className="text-2xl font-semibold text-[#1C1917] tabular-nums">{money(report.averageOrder)}</dd>
          </div>
          <div>
            <dt className="text-xs text-stone-500">Buyers</dt>
            <dd className="text-2xl font-semibold text-[#1C1917] tabular-nums">{report.newCustomers + report.returningCustomers}</dd>
            <dd className="text-xs text-stone-500 mt-0.5">{report.newCustomers} new, {report.returningCustomers} returning</dd>
          </div>
        </dl>

        <div className="grid md:grid-cols-2 gap-7">
          <div>
            {material === 'all' && (
              <dl className="grid grid-cols-2 gap-3 mb-6" data-testid="report-by-type">
                {(['crochet', 'leather'] as SaleMaterial[]).map((m) => (
                  <div key={m}>
                    <dt className="text-xs text-stone-500">{MATERIAL_LABEL[m]}</dt>
                    <dd className="text-lg font-semibold text-[#1C1917] tabular-nums">{money(report.byMaterial[m])}</dd>
                  </div>
                ))}
              </dl>
            )}
            <h3 className="text-xs text-stone-500 mb-3">Collected by how it sold</h3>
            <ul className="space-y-3">
              {CHANNELS.map((c) => (
                <li key={c}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-stone-700">{c}</span>
                    <span className="tabular-nums text-[#1C1917] font-medium">{money(report.byChannel[c])}</span>
                  </div>
                  <div className="h-2 bg-stone-100 rounded-full overflow-hidden" aria-hidden>
                    <div className="h-full rounded-full bg-[#7A5D33]" style={{ width: `${(report.byChannel[c] / maxChannel) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
            {Object.keys(report.byMethod).length > 0 && (
              <p className="mt-4 text-xs text-stone-500">
                Paid by {Object.entries(report.byMethod).sort((a, b) => b[1] - a[1]).map(([m, v]) => `${m} ${money(v)}`).join(', ')}
              </p>
            )}
          </div>
          <div>
            <h3 className="text-xs text-stone-500 mb-3">Most ordered bags</h3>
            {report.topBags.length === 0 ? (
              <p className="text-sm text-stone-500">No orders placed in {monthLabel(key)}.</p>
            ) : (
              <ol className="space-y-2 text-sm">
                {report.topBags.map((b) => (
                  <li key={b.name} className="flex justify-between gap-3">
                    <span className="text-stone-700 truncate">{b.name}</span>
                    <span className="tabular-nums text-[#1C1917]">{b.count} {b.count === 1 ? 'order' : 'orders'}, {money(b.value)}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        <details className="text-sm">
          <summary className="cursor-pointer text-xs text-stone-500 hover:text-stone-700">Every payment in {monthLabel(key)} ({report.payments})</summary>
          {report.rows.length === 0 ? (
            <p className="mt-3 text-stone-500">No payments recorded this month.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-xs tabular-nums">
                <thead>
                  <tr className="text-left text-stone-500">
                    <th className="py-1 pr-3 font-medium">Date</th>
                    <th className="py-1 pr-3 font-medium">Customer</th>
                    <th className="py-1 pr-3 font-medium">Bag</th>
                    <th className="py-1 pr-3 font-medium">Method</th>
                    <th className="py-1 font-medium text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {report.rows.map((r, i) => (
                    <tr key={`${r.orderId}-${i}`} className="border-t border-stone-100 text-stone-700">
                      <td className="py-1 pr-3 whitespace-nowrap">{r.date}</td>
                      <td className="py-1 pr-3">{r.customer}</td>
                      <td className="py-1 pr-3">{r.bag}</td>
                      <td className="py-1 pr-3 capitalize">{r.method}</td>
                      <td className="py-1 text-right">{money(r.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </details>
        <p className="text-[11px] text-stone-400">Money is counted on the day it was paid, so deposits and balances land in their own months. Donations aren’t included. A sale with both crochet and leather bags is split by their prices.</p>
      </div>
    </section>
  );
}
