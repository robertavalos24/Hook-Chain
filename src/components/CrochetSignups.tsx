import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { getAdminAuthHeaders } from './OrderPaymentActions';
import { dallasDay } from '../lib/dallasDay';
import { downloadCsv, toCsv } from '../lib/studioReports';
import { readReply } from '../lib/studioSave';

interface Signup {
  id: string;
  email: string;
  name?: string;
  createdAt?: string;
}

/** Shoppers who asked for an email about new crochet bags. Leather sign-ups are on the Leather bags page. */
export default function CrochetSignups() {
  const [list, setList] = useState<Signup[] | null>(null);
  // Set when the list could not be read, so the screen never calls that "no sign-ups yet".
  const [loadFailed, setLoadFailed] = useState(false);

  const load = async () => {
    setList(null);
    const answer = await readReply(fetch('/api/crochet-signups', { headers: getAdminAuthHeaders() }));
    const found = answer.ok && Array.isArray(answer.body?.data) ? (answer.body.data as Signup[]) : null;
    setLoadFailed(!found);
    setList(found || []);
  };

  useEffect(() => {
    void load();
  }, []);

  const count = list?.length || 0;

  const exportCsv = () => {
    if (!list) return;
    downloadCsv(
      'hook-and-chain-crochet-signups.csv',
      toCsv(['Email', 'First name', 'Signed up'], list.map((s) => [s.email, s.name || '', dallasDay(s.createdAt)]))
    );
  };

  return (
    <section className="bg-white rounded-2xl border border-stone-200/70 overflow-hidden" data-testid="crochet-signups">
      <div className="px-5 sm:px-6 py-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg text-[#1C1917]">Crochet email sign-ups</h2>
          <p className="text-[13px] text-stone-600">
            Shoppers who asked for an email when new crochet bags are ready.{count > 0 && ` ${count} so far.`}
          </p>
        </div>
        <button type="button" onClick={exportCsv} disabled={!count} className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white text-sm hover:bg-stone-50 disabled:opacity-40 cursor-pointer">
          <Download size={15} /> Spreadsheet
        </button>
      </div>
      {list === null ? (
        <p className="px-6 py-6 text-sm text-stone-500">Loading…</p>
      ) : loadFailed ? (
        <div className="px-5 sm:px-6 py-5 flex flex-wrap items-center gap-3" role="alert">
          <p className="text-sm text-rose-700">The sign-ups couldn’t be loaded. Check your connection and try again.</p>
          <button type="button" onClick={() => void load()} className="min-h-[44px] px-3 rounded-md border border-stone-300 bg-white text-sm hover:bg-stone-50 cursor-pointer">
            Try again
          </button>
        </div>
      ) : count === 0 ? (
        <p className="px-6 py-6 text-sm text-stone-500">No sign-ups yet. The form is on the home page and the shop page.</p>
      ) : (
        <ul className="divide-y divide-stone-100">
          {list.map((s) => (
            <li key={s.id} className="px-5 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="text-[14px] text-[#1C1814] break-all">
                {s.name ? `${s.name}, ` : ''}
                <span className="text-stone-700">{s.email}</span>
              </span>
              {s.createdAt && (
                <span className="text-xs text-stone-500">
                  Signed up {new Date(s.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
