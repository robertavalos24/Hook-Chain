import React, { useEffect, useState } from 'react';
import { Copy, Check, Trash2, Ticket } from 'lucide-react';
import { getAdminAuthHeaders } from './OrderPaymentActions';
import { discountLabel, discountToday, type DiscountCode } from '../lib/discounts';
import { readReply, whyNotSaved } from '../lib/studioSave';

const field = 'w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-stone-300 rounded-md focus:outline-none focus:border-[#7A5D33]';
const label = 'block text-[13px] font-medium text-[#1C1814] mb-1';

const EMPTY = { code: '', type: 'percent' as 'percent' | 'amount', value: '', appliesTo: 'all' as 'all' | 'ready' | 'custom', minSubtotal: '', maxUses: '', expiresOn: '', note: '' };

function statusOf(d: DiscountCode): { text: string; tone: string } {
  if (!d.active) return { text: 'Paused', tone: 'bg-stone-100 text-stone-600' };
  if (d.expiresOn && discountToday() > d.expiresOn) return { text: 'Expired', tone: 'bg-stone-100 text-stone-600' };
  if (d.maxUses && (d.uses || 0) >= d.maxUses) return { text: 'Used up', tone: 'bg-stone-100 text-stone-600' };
  return { text: 'Live', tone: 'bg-emerald-50 text-emerald-800 border border-emerald-200' };
}

/** Create and manage discount codes customers can enter at checkout. */
export default function DiscountCodesManager({ showToast }: { showToast?: (m: string, tone?: 'success' | 'error') => void }) {
  const [codes, setCodes] = useState<DiscountCode[]>([]);
  const [loading, setLoading] = useState(true);
  // Set when the list could not be read, so the screen never calls that "no codes yet".
  const [loadFailed, setLoadFailed] = useState(false);
  const [form, setForm] = useState({ ...EMPTY });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');

  const load = async () => {
    setLoading(true);
    const answer = await readReply(fetch('/api/discount-codes', { headers: getAdminAuthHeaders() }));
    const found = answer.ok && Array.isArray(answer.body?.data) ? (answer.body.data as DiscountCode[]) : null;
    if (found) setCodes(found);
    setLoadFailed(!found);
    setLoading(false);
  };
  useEffect(() => {
    void load();
  }, []);

  /**
   * Sends a code to the shop's records. Answers the saved code, or the sentence to show when it was
   * not saved: the shop's own sentence for a mistake in the form, `notSaved` for anything else.
   */
  const save = async (body: any, editing: boolean, notSaved: string): Promise<{ saved: DiscountCode } | { problem: string }> => {
    const answer = await readReply(
      fetch('/api/discount-codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({ ...body, editing })
      })
    );
    if (answer.ok && answer.body?.data) return { saved: answer.body.data as DiscountCode };
    return { problem: whyNotSaved(answer, notSaved) };
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const result = await save(form, false, 'The code wasn’t saved. Check your connection and try again.');
    if ('saved' in result) {
      const { saved } = result;
      setCodes((prev) => [saved, ...prev.filter((c) => c.code !== saved.code)]);
      setForm({ ...EMPTY });
      showToast?.(`Code ${saved.code} is live.`);
    } else {
      setError(result.problem);
    }
    setSaving(false);
  };

  const toggle = async (d: DiscountCode) => {
    const result = await save({ ...d, active: !d.active }, true, 'The code wasn’t changed. Check your connection and try again.');
    if ('saved' in result) {
      const { saved } = result;
      setCodes((prev) => prev.map((c) => (c.code === saved.code ? saved : c)));
    } else {
      showToast?.(result.problem, 'error');
    }
  };

  const remove = async (d: DiscountCode) => {
    if (!window.confirm(`Delete the code ${d.code}? Customers won't be able to use it.`)) return;
    const answer = await readReply(
      fetch(`/api/discount-codes/${encodeURIComponent(d.code)}`, { method: 'DELETE', headers: getAdminAuthHeaders() })
    );
    if (answer.ok) setCodes((prev) => prev.filter((c) => c.code !== d.code));
    else showToast?.('The code wasn’t deleted. Check your connection and try again.', 'error');
  };

  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      setTimeout(() => setCopied(''), 1500);
    } catch (_) {}
  };

  return (
    <div className="space-y-6" data-testid="discount-codes">
      <section className="bg-white rounded-2xl border border-stone-200/70 p-5 sm:p-6">
        <h2 className="font-serif text-lg text-[#1C1917] flex items-center gap-2">
          <Ticket size={18} className="text-[#7A5D33]" /> New discount code
        </h2>
        <p className="text-[13px] text-stone-600 mt-1">
          Customers type it at checkout. It comes off the bag price (not the gift wrap), and the site checks it before taking payment.
        </p>
        <form onSubmit={create} className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className={label} htmlFor="dc-code">Code</label>
            <input id="dc-code" data-testid="dc-code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '') })} placeholder="THANKYOU10" className={`${field} tracking-wide`} maxLength={24} />
          </div>
          <div>
            <span className={label}>Takes off</span>
            <div className="flex gap-2">
              <input aria-label="Amount" data-testid="dc-value" type="number" inputMode="decimal" min="0" step="1" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} placeholder="10" className={field} />
              <select aria-label="Percent or dollars" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as any })} className={`${field} w-24`}>
                <option value="percent">%</option>
                <option value="amount">$</option>
              </select>
            </div>
          </div>
          <div>
            <label className={label} htmlFor="dc-applies">Works on</label>
            <select id="dc-applies" value={form.appliesTo} onChange={(e) => setForm({ ...form, appliesTo: e.target.value as any })} className={field}>
              <option value="all">Everything</option>
              <option value="ready">Ready-made bags only</option>
              <option value="custom">Custom orders only</option>
            </select>
          </div>
          <div>
            <label className={label} htmlFor="dc-expires">Last day (optional)</label>
            <input id="dc-expires" type="date" value={form.expiresOn} onChange={(e) => setForm({ ...form, expiresOn: e.target.value })} className={field} />
          </div>
          <div>
            <label className={label} htmlFor="dc-max">How many times (optional)</label>
            <input id="dc-max" type="number" inputMode="numeric" min="0" step="1" value={form.maxUses} onChange={(e) => setForm({ ...form, maxUses: e.target.value })} placeholder="No limit" className={field} />
          </div>
          <div>
            <label className={label} htmlFor="dc-min">Bag price at least (optional)</label>
            <input id="dc-min" type="number" inputMode="decimal" min="0" step="1" value={form.minSubtotal} onChange={(e) => setForm({ ...form, minSubtotal: e.target.value })} placeholder="$0" className={field} />
          </div>
          <div className="sm:col-span-2">
            <label className={label} htmlFor="dc-note">Note to yourself (optional)</label>
            <input id="dc-note" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Thank-you code for repeat buyers" className={field} maxLength={140} />
          </div>
          <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center gap-3">
            <button type="submit" disabled={saving} data-testid="dc-create" className="min-h-[44px] px-5 rounded-md bg-[#1C1814] hover:bg-[#7A5D33] text-[#F5F0E8] text-sm disabled:opacity-50">
              {saving ? 'Saving…' : 'Create code'}
            </button>
            {error && <p className="text-[13px] text-rose-700" role="alert">{error}</p>}
          </div>
        </form>
      </section>

      <section className="bg-white rounded-2xl border border-stone-200/70 overflow-hidden">
        <h2 className="px-5 sm:px-6 py-4 border-b border-stone-100 font-serif text-base text-[#1C1917]">Your codes</h2>
        {!loading && loadFailed && (
          <div className="px-5 sm:px-6 py-5 flex flex-wrap items-center gap-3" role="alert" data-testid="dc-not-loaded">
            <p className="text-sm text-rose-700">Your codes couldn’t be loaded. Check your connection and try again.</p>
            <button type="button" onClick={() => void load()} className="min-h-[40px] px-3 rounded-md border border-stone-300 bg-white text-sm hover:bg-stone-50">
              Try again
            </button>
          </div>
        )}
        {loading ? (
          <p className="px-6 py-6 text-sm text-stone-500">Loading…</p>
        ) : codes.length === 0 ? (
          loadFailed ? null : (
            <p className="px-6 py-6 text-sm text-stone-500">No codes yet. Create one above, then share it or add it to a thank-you email.</p>
          )
        ) : (
          <ul className="divide-y divide-stone-100">
            {codes.map((d) => {
              const st = statusOf(d);
              return (
                <li key={d.code} className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-3" data-testid="dc-row">
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-medium text-[#1C1814] flex items-center gap-2 flex-wrap">
                      <span className="tracking-wide">{d.code}</span>
                      <span className={`text-[11px] px-2 py-0.5 rounded-full ${st.tone}`}>{st.text}</span>
                    </p>
                    <p className="text-xs text-stone-600">
                      {discountLabel(d)}
                      {d.appliesTo === 'ready' ? ', ready-made only' : d.appliesTo === 'custom' ? ', custom orders only' : ''}
                      {d.minSubtotal ? `, bags $${d.minSubtotal}+` : ''}
                      {d.expiresOn ? `, until ${new Date(`${d.expiresOn}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}` : ''}
                    </p>
                    <p className="text-xs text-stone-500">
                      Used {d.uses || 0}{d.maxUses ? ` of ${d.maxUses}` : ''} {(d.uses || 0) === 1 && !d.maxUses ? 'time' : 'times'}
                    </p>
                    {d.note && <p className="text-xs text-stone-500">Note: {d.note}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button type="button" onClick={() => copy(d.code)} className="min-h-[40px] px-3 rounded-md border border-stone-200 text-xs inline-flex items-center gap-1.5 hover:bg-stone-50" aria-label={`Copy ${d.code}`}>
                      {copied === d.code ? <Check size={14} /> : <Copy size={14} />} {copied === d.code ? 'Copied' : 'Copy'}
                    </button>
                    <button type="button" onClick={() => toggle(d)} className="min-h-[40px] px-3 rounded-md border border-stone-200 text-xs hover:bg-stone-50">
                      {d.active ? 'Pause' : 'Turn on'}
                    </button>
                    <button type="button" onClick={() => remove(d)} className="min-h-[40px] min-w-[40px] rounded-md border border-stone-200 text-stone-600 hover:text-rose-700 hover:border-rose-200 inline-flex items-center justify-center" aria-label={`Delete ${d.code}`}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
