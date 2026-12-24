import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, X, ShoppingBag, Package, User, Briefcase } from 'lucide-react';
import { getAdminAuthHeaders } from './OrderPaymentActions';
import { customerLabel, customerRealName } from '../lib/customerName';
import { dollars } from '../lib/money';
import { orderNumbers, orderStatusLabel } from '../lib/orderRows';
import { matchesOrderSearch } from '../lib/productionBoard';
import { bagState, bagStateLabel, isDonatedReadyMadePiece } from '../lib/readyMadeStock';
import { LEATHER_STATUS_LABEL, formatLeatherPrice, type LeatherPiece } from '../lib/leatherPieces';
import { bagNameFrom } from '../lib/saleMaterial';

type Result =
  | { kind: 'order'; key: string; title: string; detail: string; item: any }
  | { kind: 'bag'; key: string; title: string; detail: string; item: any }
  | { kind: 'leather'; key: string; title: string; detail: string; item: LeatherPiece }
  | { kind: 'customer'; key: string; title: string; detail: string; name: string };

interface Props {
  orders: any[];
  bags: any[];
  onOpenOrder: (order: any) => void;
  onOpenBag: (bag: any) => void;
  onOpenLeatherBag: (bag: LeatherPiece) => void;
  onFindCustomer: (name: string) => void;
}

const norm = (v: unknown) => String(v ?? '').toLowerCase().trim();
const money = (n: unknown) => {
  const v = Number(n);
  return Number.isFinite(v) && v > 0 ? dollars(v) : '';
};

/** One search box for the whole studio: orders, bags, leather bags and customers. Opens with ⌘K, Ctrl+K or "/". */
export default function StudioSearch({ orders, bags, onOpenOrder, onOpenBag, onOpenLeatherBag, onFindCustomer }: Props) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const [leatherBags, setLeatherBags] = useState<LeatherPiece[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (open) {
      setQ('');
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 30);
      // Loaded on open so a status changed a moment ago is right. If it fails, the rest of the search still works.
      fetch('/api/leather-pieces', { headers: getAdminAuthHeaders() })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => Array.isArray(j?.data) && setLeatherBags(j.data))
        .catch((err) => console.warn('Leather bags could not be loaded for search', err));
    }
  }, [open]);

  const results = useMemo<Result[]>(() => {
    const term = norm(q);
    if (term.length < 2) return [];
    const words = term.split(/\s+/);
    const hit = (hay: string) => words.every((w) => hay.includes(w));

    const orderHits: Result[] = [];
    const customers = new Map<string, { name: string; email: string; count: number; spent: number }>();
    const numbers = orderNumbers(orders);
    for (const o of orders) {
      const name = customerRealName(o);
      const who = customerLabel(o);
      const email = String(o.customerEmail || (String(o.customerContact || '').includes('@') ? o.customerContact : '') || '').trim();
      const bag = bagNameFrom(o, ['bagName', 'recipeName', 'model'], '');
      const status = orderStatusLabel(o.status);
      const number = numbers.get(String(o.id || o.orderId));
      const more = norm([o.status, status, o.giftNote].join(' '));
      if (words.every((word) => more.includes(word) || matchesOrderSearch(o, word, bag, number))) {
        orderHits.push({
          kind: 'order',
          key: `o-${o.id || o.orderId}`,
          title: who,
          detail: [`#${number}`, bag, status, money(o.total ?? o.totalPrice ?? o.totalAmount ?? o.customPrice)].filter(Boolean).join(', '),
          item: o
        });
      }
      if (name) {
        const k = norm(email || name);
        const c = customers.get(k) || { name, email, count: 0, spent: 0 };
        c.count += 1;
        c.spent += Number(o.amountPaid || 0) || 0;
        customers.set(k, c);
      }
    }
    const customerHits: Result[] = [...customers.values()]
      .filter((c) => hit(norm(`${c.name} ${c.email}`)))
      .slice(0, 4)
      .map((c) => ({
        kind: 'customer',
        key: `c-${norm(c.email || c.name)}`,
        title: c.name,
        detail: [c.email, `${c.count} ${c.count === 1 ? 'order' : 'orders'}`, c.spent > 0 ? `${money(c.spent)} paid` : ''].filter(Boolean).join(', '),
        name: c.name
      }));
    const bagHits: Result[] = bags
      .filter((b) => hit(norm([b.name, b.color, b.status, b.id, b.slug].join(' '))))
      .slice(0, 5)
      .map((b) => ({
        kind: 'bag',
        key: `b-${b.id}`,
        title: String(b.name || 'Bag').replace(/^The\s+/i, ''),
        detail: [bagStateLabel(b, bagState(b, isDonatedReadyMadePiece(b))), money(b.retailPrice ?? b.price)].filter(Boolean).join(', '),
        item: b
      }));
    const leatherHits: Result[] = leatherBags
      .filter((b) => hit(norm(['leather', b.name, b.size, b.colour, LEATHER_STATUS_LABEL[b.status]].join(' '))))
      .slice(0, 5)
      .map((b) => ({
        kind: 'leather',
        key: `l-${b.id}`,
        title: b.name,
        detail: [b.size, b.colour, LEATHER_STATUS_LABEL[b.status], formatLeatherPrice(b.price)].filter(Boolean).join(', '),
        item: b
      }));
    return [...orderHits.slice(0, 6), ...customerHits, ...bagHits, ...leatherHits];
  }, [q, orders, bags, leatherBags]);

  useEffect(() => setActive(0), [q]);

  const choose = (r: Result | undefined) => {
    if (!r) return;
    setOpen(false);
    if (r.kind === 'order') onOpenOrder(r.item);
    else if (r.kind === 'bag') onOpenBag(r.item);
    else if (r.kind === 'leather') onOpenLeatherBag(r.item);
    else onFindCustomer(r.name);
  };

  const icon = { order: ShoppingBag, bag: Package, leather: Briefcase, customer: User } as const;
  const groupLabel = { order: 'Orders', customer: 'Customers', bag: 'Bags', leather: 'Leather bags' } as const;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-testid="studio-search-open"
        className="min-h-[44px] min-w-[44px] inline-flex items-center gap-2 px-3 rounded-full border border-stone-200 bg-[#F5F0E8] text-stone-600 hover:text-[#1C1814] text-[13px] cursor-pointer"
        aria-label="Search orders, bags and customers"
      >
        <Search size={15} />
        <span className="hidden sm:inline">Search</span>
        <kbd className="hidden lg:inline text-[11px] text-stone-400 border border-stone-200 rounded px-1">⌘K</kbd>
      </button>

      {/* On the page body, not in the header: on phones the top bar covered the search box */}
      {open && createPortal(
        <div
          className="fixed inset-0 z-[99990] bg-[#1C1814]/40 backdrop-blur-[2px] flex items-start justify-center p-3 sm:p-6 sm:pt-[12vh]"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Search the studio"
        >
          <div
            className="w-full max-w-xl bg-[#FCFAF6] border border-[#1C1814]/10 shadow-2xl rounded-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 px-4 border-b border-[#1C1814]/10">
              <Search size={17} className="text-stone-400 shrink-0" />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setOpen(false);
                  else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(results.length - 1, a + 1)); }
                  else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
                  else if (e.key === 'Enter') { e.preventDefault(); choose(results[active]); }
                }}
                placeholder="Name, email, order number or bag"
                data-testid="studio-search-input"
                className="flex-1 min-h-[56px] bg-transparent text-[16px] text-[#1C1814] placeholder:text-stone-400 focus:outline-none"
                aria-label="Search"
              />
              <button type="button" onClick={() => setOpen(false)} className="min-w-[44px] min-h-[44px] flex items-center justify-center text-stone-400 hover:text-stone-700 cursor-pointer" aria-label="Close search">
                <X size={18} />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto py-2" role="listbox" aria-label="Results">
              {norm(q).length < 2 ? (
                <p className="px-4 py-6 text-sm text-stone-500">Type at least two letters to search orders, customers and bags.</p>
              ) : results.length === 0 ? (
                <p className="px-4 py-6 text-sm text-stone-500">Nothing matches “{q}”. Try a first name, part of an email or a bag colour.</p>
              ) : (
                results.map((r, i) => {
                  const Icon = icon[r.kind];
                  const showGroup = i === 0 || results[i - 1].kind !== r.kind;
                  return (
                    <React.Fragment key={r.key}>
                      {showGroup && <p className="px-4 pt-3 pb-1 text-[11px] uppercase tracking-[0.14em] text-stone-400">{groupLabel[r.kind]}</p>}
                      <button
                        type="button"
                        role="option"
                        aria-selected={i === active}
                        onMouseEnter={() => setActive(i)}
                        onClick={() => choose(r)}
                        className={`w-full text-left px-4 min-h-[52px] flex items-center gap-3 cursor-pointer ${i === active ? 'bg-[#EFE5D3]/70' : ''}`}
                      >
                        <Icon size={16} className="text-[#7A5D33] shrink-0" />
                        <span className="min-w-0">
                          <span className="block text-[14px] text-[#1C1814] truncate">{r.title}</span>
                          <span className="block text-[12px] text-stone-500 truncate">{r.detail}</span>
                        </span>
                      </button>
                    </React.Fragment>
                  );
                })
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
