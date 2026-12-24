import React, { useEffect, useState } from 'react';
import { Download, ExternalLink } from 'lucide-react';
import { getAdminAuthHeaders } from './OrderPaymentActions';
import { dallasDay } from '../lib/dallasDay';
import { downloadCsv, toCsv } from '../lib/studioReports';
import { readReply } from '../lib/studioSave';

interface Signup {
  id: string;
  email: string;
  name?: string;
  interests?: string[];
  createdAt?: string;
}

const INTEREST_LABEL: Record<string, string> = { 'ready-made': 'Ready-made', custom: 'Made for them' };

/** Who signed up on the Hook & Chain Leather "coming soon" page. */
export default function LeatherSignups() {
  const [list, setList] = useState<Signup[] | null>(null);
  // Set when the list could not be read, so the screen never calls that "no sign-ups yet".
  const [loadFailed, setLoadFailed] = useState(false);

  const load = async () => {
    setList(null);
    const answer = await readReply(fetch('/api/leather-signups', { headers: getAdminAuthHeaders() }));
    const found = answer.ok && Array.isArray(answer.body?.data) ? (answer.body.data as Signup[]) : null;
    setLoadFailed(!found);
    setList(found || []);
  };

  useEffect(() => {
    void load();
  }, []);

  const exportCsv = () => {
    if (!list) return;
    downloadCsv(
      'hook-and-chain-leather-signups.csv',
      toCsv(['Email', 'First name', 'Interested in', 'Signed up'], list.map((s) => [s.email, s.name || '', (s.interests || []).map((i) => INTEREST_LABEL[i] || i).join('; '), dallasDay(s.createdAt)]))
    );
  };

  const count = list?.length || 0;
  const want = (k: string) => (list || []).filter((s) => (s.interests || []).includes(k)).length;

  return (
    <section className="bg-white rounded-2xl border border-stone-200/70 overflow-hidden" data-testid="leather-signups">
      <div className="px-5 sm:px-6 py-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg text-[#1C1917]">Hook &amp; Chain Leather sign-ups</h2>
          <p className="text-[13px] text-stone-600">
            People waiting to hear when the leather bags are ready.
            {count > 0 && ` ${want('ready-made')} ${want('ready-made') === 1 ? 'wants' : 'want'} ready-made, ${want('custom')} ${want('custom') === 1 ? 'wants' : 'want'} one made for them.`}
          </p>
        </div>
        <div className="flex gap-2">
          <a href="/leather" target="_blank" rel="noopener noreferrer" className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white text-sm hover:bg-stone-50">
            <ExternalLink size={15} /> See the page
          </a>
          <button type="button" onClick={exportCsv} disabled={!count} className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white text-sm hover:bg-stone-50 disabled:opacity-40 cursor-pointer">
            <Download size={15} /> Spreadsheet
          </button>
        </div>
      </div>
      {list === null ? (
        <p className="px-6 py-6 text-sm text-stone-500">Loading…</p>
      ) : loadFailed ? (
        <div className="px-5 sm:px-6 py-5 flex flex-wrap items-center gap-3" role="alert">
          <p className="text-sm text-rose-700">The sign-ups couldn’t be loaded. Check your connection and try again.</p>
          <button type="button" onClick={() => void load()} className="min-h-[40px] px-3 rounded-md border border-stone-300 bg-white text-sm hover:bg-stone-50">
            Try again
          </button>
        </div>
      ) : count === 0 ? (
        <p className="px-6 py-6 text-sm text-stone-500">No sign-ups yet. Share hookandchain.co/leather on Instagram to start the list.</p>
      ) : (
        <ul className="divide-y divide-stone-100">
          {list.map((s) => (
            <li key={s.id} className="px-5 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="text-[14px] text-[#1C1814]">
                {s.name ? `${s.name}, ` : ''}
                <span className="text-stone-700">{s.email}</span>
              </span>
              <span className="text-xs text-stone-500">
                {(s.interests || []).map((i) => INTEREST_LABEL[i] || i).join(', ') || 'No preference'}
                {s.createdAt ? `. Signed up ${new Date(s.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}` : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
