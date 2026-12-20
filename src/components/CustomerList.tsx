import React, { useMemo, useState } from 'react';
import { Download, Mail, MessageSquare, Search, Users } from 'lucide-react';
import { buildCustomers, downloadCsv, toCsv } from '../lib/studioReports';
import EmailCustomerModal from './EmailCustomerModal';

const money = (n: number) => `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const shortDate = (iso: string) =>
  iso ? new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';

type Filter = 'all' | 'repeat' | 'owed';

/** Everyone who has ordered, with repeat buyers and open balances easy to spot. */
export default function CustomerList({ orders, onShowOrders }: { orders: any[]; onShowOrders: (name: string) => void }) {
  const customers = useMemo(() => buildCustomers(orders), [orders]);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [emailing, setEmailing] = useState<{ name: string; orders: any[] } | null>(null);

  // That customer's orders, newest first (matched by email, or by name when there's no email)
  const ordersFor = (c: { email: string; name: string }) => {
    const email = String(c.email || '').toLowerCase().trim();
    const name = String(c.name || '').toLowerCase().trim();
    return orders
      .filter((o) => {
        const oe = String(o?.customerEmail || '').toLowerCase().trim();
        const on = String(o?.customerName || '').toLowerCase().trim();
        return email ? oe === email : Boolean(name) && on === name;
      })
      .sort((a, b) => String(b?.createdAt || '').localeCompare(String(a?.createdAt || '')));
  };

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return customers.filter((c) => {
      if (filter === 'repeat' && c.orders < 2) return false;
      if (filter === 'owed' && c.owed <= 0) return false;
      return !term || `${c.name} ${c.email} ${c.phone} ${c.bags.join(' ')}`.toLowerCase().includes(term);
    });
  }, [customers, q, filter]);

  const repeatCount = customers.filter((c) => c.orders > 1).length;
  const owedCount = customers.filter((c) => c.owed > 0).length;

  const exportCsv = () => {
    const csv = toCsv(
      ['Name', 'Email', 'Phone', 'Orders', 'Paid (USD)', 'Owed (USD)', 'First order', 'Last order', 'Bags'],
      shown.map((c) => [c.name, c.email, c.phone, c.orders, c.spent.toFixed(2), c.owed.toFixed(2), c.firstOrder, c.lastOrder, c.bags.join('; ')])
    );
    downloadCsv('hook-and-chain-customers.csv', csv);
  };

  return (
    <section aria-labelledby="customers-heading" data-testid="customer-list" className="bg-white rounded-2xl border border-stone-200/70 overflow-hidden">
      <div className="px-5 sm:px-6 py-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-3">
        <h2 id="customers-heading" className="font-serif text-base text-[#1C1917] flex items-center gap-2">
          <Users size={18} className="text-[#7A5D33]" />
          Customers <span className="font-sans text-sm text-stone-500">({customers.length})</span>
        </h2>
        <button type="button" onClick={exportCsv} className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white text-sm hover:bg-stone-50 cursor-pointer">
          <Download size={15} /> Spreadsheet
        </button>
      </div>

      <div className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row gap-3 sm:items-center border-b border-stone-100">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Find a customer"
            aria-label="Find a customer"
            className="w-full min-h-[44px] pl-9 pr-3 border border-stone-300 rounded-md bg-white text-sm focus:outline-none focus:border-[#7A5D33]"
          />
        </div>
        <div role="group" aria-label="Show" className="flex gap-1.5">
          {([
            ['all', `Everyone`],
            ['repeat', `Repeat buyers (${repeatCount})`],
            ['owed', `Owe a balance (${owedCount})`]
          ] as Array<[Filter, string]>).map(([f, t]) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={`min-h-[44px] px-3 rounded-md text-xs whitespace-nowrap cursor-pointer ${filter === f ? 'bg-[#1C1814] text-[#F5F0E8]' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'}`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="px-6 py-8 text-sm text-stone-500">
          {customers.length === 0 ? 'Customers appear here after their first order.' : 'No customers match. Try another name or clear the filter.'}
        </p>
      ) : (
        <ul className="divide-y divide-stone-100">
          {shown.map((c) => (
            <li key={c.key} className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-3" data-testid="customer-row">
              <div className="min-w-0 flex-1">
                <p className="text-[15px] text-[#1C1814] font-medium flex items-center gap-2 flex-wrap">
                  {c.name || c.email}
                  {c.orders > 1 && <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#EFE5D3] text-[#5A4224]">Repeat buyer</span>}
                  {c.owed > 0 && <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200">Owes {money(c.owed)}</span>}
                </p>
                <p className="text-xs text-stone-500 truncate">
                  {c.orders} {c.orders === 1 ? 'order' : 'orders'}, {money(c.spent)} paid, last {shortDate(c.lastOrder)}
                </p>
                <p className="text-xs text-stone-500 truncate">{c.bags.join(', ')}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {c.email && (
                  <button type="button" onClick={() => setEmailing({ name: c.name || c.email, orders: ordersFor(c) })} data-testid="customer-email-btn" className="min-h-[40px] min-w-[40px] px-2.5 inline-flex items-center justify-center gap-1.5 rounded-md border border-stone-200 text-xs text-stone-700 hover:bg-stone-50 cursor-pointer" aria-label={`Email ${c.name || c.email}`}>
                    <Mail size={14} /> <span className="hidden sm:inline">Email</span>
                  </button>
                )}
                {c.phone && c.phone.replace(/\D/g, '').length >= 10 && (
                  <a href={`sms:${c.phone.replace(/[^\d+]/g, '')}`} className="min-h-[40px] min-w-[40px] px-2.5 inline-flex items-center justify-center gap-1.5 rounded-md border border-stone-200 text-xs text-stone-700 hover:bg-stone-50" aria-label={`Text ${c.name}`}>
                    <MessageSquare size={14} /> <span className="hidden sm:inline">Text</span>
                  </a>
                )}
                <button type="button" onClick={() => onShowOrders(c.name || c.email)} className="min-h-[40px] px-3 rounded-md bg-[#1C1814] hover:bg-[#7A5D33] text-[#F5F0E8] text-xs cursor-pointer">
                  Their orders
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {emailing && emailing.orders.length > 0 && (
        <EmailCustomerModal orders={emailing.orders} customerName={emailing.name} onClose={() => setEmailing(null)} />
      )}
    </section>
  );
}
