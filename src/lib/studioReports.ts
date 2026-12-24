import { customerLabel, customerRealName } from './customerName';
import { normalizeOrderPayments, paymentMethodInWords, paymentPurpose } from './orderPayments';
import { bagNameFrom, cleanBagName, leatherShare, matchesMaterial, materialPart, orderLines, orderMaterial, ownBagName, type MaterialFilter, type OrderMaterial, type SaleMaterial } from './saleMaterial';
import { readyMadePayLink, soldInPerson, unnamedBag, unpaidPayLink } from './salePlace';

/** Pure helpers behind the studio's sales report and customer list. */

export type SaleChannel = 'Custom orders' | 'Ready-made online' | 'In person';

export const isDonationOrder = (o: any) =>
  o?.isDonation === true || /donat/i.test(String(o?.status || '')) || /donat/i.test(String(o?.source || ''));

export function orderChannel(o: any): SaleChannel {
  if (soldInPerson(o)) return 'In person';
  // A pay link that was sent, or a bill from Square: for a bag from the shop, or for one that still has to be made.
  if (['Remote_Invoice', 'Square'].includes(o?.origin)) return readyMadePayLink(o) ? 'Ready-made online' : 'Custom orders';
  if (/pos|in_person/i.test(String(o?.origin || ''))) return 'In person';
  const src = String(o?.source || '').toLowerCase();
  if (src.includes('pos') || src.includes('market') || src.includes('in_person') || src.includes('register')) return 'In person';
  if (src.includes('boutique') || src.includes('ready') || src === 'online' || o?.tenderType === 'STUDIO_RESERVATION') return 'Ready-made online';
  return 'Custom orders';
}

const NAME_FIELDS = ['bagName', 'recipeName', 'model', 'baseModel'];

export function orderBagName(o: any, otherwise = unnamedBag(o)): string {
  return bagNameFrom(o, NAME_FIELDS, otherwise);
}

/** The bags behind an order's total, and how many of each. A sale of several bags is shared out by their prices. */
function bagsSold(o: any, only: MaterialFilter, total: number): Array<{ name: string; count: number; value: number }> {
  const listed = orderLines(o).filter((line) => line.name);
  if (listed.length < 2) {
    return [{ name: ownBagName(o, NAME_FIELDS) || listed[0]?.name || unnamedBag(o), count: listed[0]?.quantity ?? 1, value: total }];
  }
  const lines = orderLines(o, only).filter((line) => line.name);
  const worth = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const pieces = lines.reduce((sum, line) => sum + line.quantity, 0);
  return lines.map(({ name, price, quantity }) => ({
    name,
    count: quantity,
    value: total * (worth > 0 ? (price * quantity) / worth : quantity / pieces)
  }));
}

/** Tells returning customers from new ones. "" for a sale without a name or an email: those aren't all one customer. */
export function customerKey(o: any): string {
  const email = String(o?.customerEmail || (String(o?.customerContact || '').includes('@') ? o.customerContact : '') || '').trim().toLowerCase();
  if (email) return email;
  const name = customerRealName(o).toLowerCase();
  return name ? `name:${name}` : '';
}

const orderTime = (o: any) => {
  const t = new Date(o?.createdAt || o?.date || o?.orderDate || 0).getTime();
  return Number.isFinite(t) ? t : 0;
};

export const monthKey = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export function monthLabel(key: string) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export interface MonthReport {
  key: string;
  collected: number;
  payments: number;
  ordersPlaced: number;
  orderValue: number;
  averageOrder: number;
  byChannel: Record<SaleChannel, number>;
  byMaterial: Record<SaleMaterial, number>;
  byMethod: Record<string, number>;
  topBags: Array<{ name: string; count: number; value: number }>;
  newCustomers: number;
  returningCustomers: number;
  rows: Array<{ date: string; customer: string; bag: string; material: OrderMaterial; channel: SaleChannel; method: string; type: string; amount: number; orderId: string }>;
}

/**
 * Money is counted when it was paid (each payment's date), so a deposit in
 * March and the balance in April land in their own months. Orders placed are
 * counted by order date.
 * With a type picked, only that type's money is counted: a sale with both kinds is
 * split by the price of its bags.
 */
export function buildMonthReport(orders: any[], key: string, only: MaterialFilter = 'all'): MonthReport {
  // A pay link is a sale once it's paid.
  const everything = orders.filter((o) => !isDonationOrder(o) && !unpaidPayLink(o));
  const live = everything.filter((o) => matchesMaterial(orderMaterial(o), only));
  const totalOf = (o: any) => materialPart(normalizeOrderPayments(o).total, leatherShare(o), only);
  const firstOrderByCustomer = new Map<string, number>();
  for (const o of everything) {
    const k = customerKey(o);
    const t = orderTime(o);
    if (k && t && (!firstOrderByCustomer.has(k) || t < (firstOrderByCustomer.get(k) as number))) firstOrderByCustomer.set(k, t);
  }

  const byChannel: Record<SaleChannel, number> = { 'Custom orders': 0, 'Ready-made online': 0, 'In person': 0 };
  const byMaterial: Record<SaleMaterial, number> = { crochet: 0, leather: 0 };
  const byMethod: Record<string, number> = {};
  const rows: MonthReport['rows'] = [];
  let collected = 0;

  for (const o of live) {
    const norm = normalizeOrderPayments(o);
    const share = leatherShare(o);
    for (const p of norm.payments) {
      const t = new Date(p.date).getTime();
      if (!Number.isFinite(t) || monthKey(t) !== key) continue;
      const amount = materialPart(Number(p.amount) || 0, share, only);
      if (amount === 0) continue;
      collected += amount;
      if (only === 'all') {
        byMaterial.leather += materialPart(amount, share, 'leather');
        byMaterial.crochet += materialPart(amount, share, 'crochet');
      } else byMaterial[only] += amount;
      const channel = orderChannel(o);
      byChannel[channel] += amount;
      const method = paymentMethodInWords(p.method);
      byMethod[method] = (byMethod[method] || 0) + amount;
      rows.push({
        date: new Date(t).toISOString().slice(0, 10),
        customer: customerLabel(o),
        bag: orderBagName(o),
        material: only === 'all' ? orderMaterial(o) : only,
        channel,
        method,
        type: paymentPurpose(o, p),
        amount,
        orderId: String(o.id || o.orderId || '')
      });
    }
  }

  const placed = live.filter((o) => orderTime(o) && monthKey(orderTime(o)) === key);
  const orderValue = placed.reduce((sum, o) => sum + totalOf(o), 0);
  const bagMap = new Map<string, { name: string; count: number; value: number }>();
  const seenCustomers = new Set<string>();
  let newCustomers = 0;
  let returningCustomers = 0;
  for (const o of placed) {
    for (const bag of bagsSold(o, only, totalOf(o))) {
      const name = cleanBagName(bag.name).split(/\s+[-–—·]\s+/)[0];
      const b = bagMap.get(name) || { name, count: 0, value: 0 };
      b.count += bag.count;
      b.value += bag.value;
      bagMap.set(name, b);
    }
    const k = customerKey(o);
    if (k && !seenCustomers.has(k)) {
      seenCustomers.add(k);
      if (firstOrderByCustomer.get(k) === orderTime(o)) newCustomers += 1;
      else returningCustomers += 1;
    }
  }

  rows.sort((a, b) => a.date.localeCompare(b.date));
  return {
    key,
    collected: Math.round(collected * 100) / 100,
    payments: rows.length,
    ordersPlaced: placed.length,
    orderValue: Math.round(orderValue * 100) / 100,
    averageOrder: placed.length ? Math.round((orderValue / placed.length) * 100) / 100 : 0,
    byChannel,
    byMaterial,
    byMethod,
    topBags: [...bagMap.values()]
      .map((bag) => ({ ...bag, value: Math.round(bag.value * 100) / 100 }))
      .sort((a, b) => b.count - a.count || b.value - a.value)
      .slice(0, 5),
    newCustomers,
    returningCustomers,
    rows
  };
}

/** Months that have any order or payment, newest first (always includes this month). */
export function reportMonths(orders: any[]): string[] {
  const keys = new Set<string>([monthKey(Date.now())]);
  for (const o of orders) {
    const t = orderTime(o);
    if (t) keys.add(monthKey(t));
    for (const p of normalizeOrderPayments(o).payments) {
      const pt = new Date(p.date).getTime();
      if (Number.isFinite(pt)) keys.add(monthKey(pt));
    }
  }
  return [...keys].sort().reverse();
}

export interface CustomerSummary {
  key: string;
  name: string;
  email: string;
  phone: string;
  orders: number;
  spent: number;
  owed: number;
  firstOrder: string;
  lastOrder: string;
  bags: string[];
}

export function buildCustomers(orders: any[]): CustomerSummary[] {
  const map = new Map<string, CustomerSummary & { _first: number; _last: number }>();
  for (const o of orders) {
    if (isDonationOrder(o)) continue;
    const k = customerKey(o);
    if (!k) continue;
    const t = orderTime(o);
    const norm = normalizeOrderPayments(o);
    const c =
      map.get(k) ||
      { key: k, name: customerRealName(o), email: k.startsWith('name:') ? '' : k, phone: '', orders: 0, spent: 0, owed: 0, firstOrder: '', lastOrder: '', bags: [], _first: Infinity, _last: 0 };
    c.orders += 1;
    c.spent += norm.amountPaid;
    c.owed += norm.balanceDue;
    if (!c.phone && o.customerPhone) c.phone = String(o.customerPhone);
    if (t && t < c._first) c._first = t;
    if (t && t >= c._last) {
      c._last = t;
      c.name = customerRealName(o) || c.name;
    }
    const bag = orderBagName(o);
    if (!c.bags.includes(bag)) c.bags.push(bag);
    map.set(k, c);
  }
  return [...map.values()]
    .map(({ _first, _last, ...c }) => ({
      ...c,
      spent: Math.round(c.spent * 100) / 100,
      owed: Math.round(c.owed * 100) / 100,
      firstOrder: Number.isFinite(_first) ? new Date(_first).toISOString().slice(0, 10) : '',
      lastOrder: _last ? new Date(_last).toISOString().slice(0, 10) : ''
    }))
    .sort((a, b) => b.lastOrder.localeCompare(a.lastOrder));
}

/** CSV with a header row; values are quoted and formula-looking cells are neutralised. */
export function toCsv(header: string[], rows: Array<Array<string | number>>): string {
  const cell = (v: string | number) => {
    let s = String(v ?? '');
    if (/^[=+\-@]/.test(s) && typeof v !== 'number') s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  return [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
}

export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
