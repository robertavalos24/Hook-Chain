import React, { useEffect, useState } from 'react';
import { NOT_SAVED, readReply, whyNotSaved, whyNotSent } from '../lib/studioSave';
import { INVITE_HOURS, MAX_PREORDER_LIMIT, readPreorderLimit, type WaitlistEntry } from '../lib/preorders';
import { getAdminAuthHeaders } from './OrderPaymentActions';

interface Desk {
  limit: number;
  taken: number;
  held: number;
  free: number;
  waitlist: Array<WaitlistEntry & { inviteRanOut: boolean }>;
}

const people = (n: number) => (n === 1 ? '1 person' : `${n} people`);
const shortDate = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');
const dayAndTime = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');

function turnLine(entry: Desk['waitlist'][number]): string {
  if (entry.inviteRanOut) return `Invitation ran out ${dayAndTime(entry.inviteExpiresAt)}`;
  if (entry.status === 'invited') return `Invited, place saved until ${dayAndTime(entry.inviteExpiresAt)}`;
  return `Joined ${shortDate(entry.joinedAt)}`;
}

/** How many leather preorders are open, how many the shop takes at once, and who is waiting for a place. */
export default function PreorderDesk({ showToast }: { showToast?: (msg: string, type?: 'success' | 'error') => void }) {
  const [desk, setDesk] = useState<Desk | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [limitDraft, setLimitDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    const answer = await readReply(fetch('/api/leather-preorders', { headers: getAdminAuthHeaders() }));
    const found = answer.ok && Array.isArray(answer.body?.data?.waitlist) ? (answer.body.data as Desk) : null;
    setLoadFailed(!found);
    if (found) setDesk(found);
  };
  useEffect(() => {
    void load();
  }, []);

  const saveLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (limitDraft === null) return;
    setError('');
    if (readPreorderLimit(limitDraft) === null) return setError(`Type a whole number from 0 to ${MAX_PREORDER_LIMIT}.`);
    setBusy('limit');
    const answer = await readReply(
      fetch('/api/leather-preorders/limit', { method: 'POST', headers: getAdminAuthHeaders(), body: JSON.stringify({ limit: limitDraft.trim() }) })
    );
    if (answer.ok) {
      setLimitDraft(null);
      showToast?.('Preorder limit saved');
      await load();
    } else setError(whyNotSaved(answer, NOT_SAVED));
    setBusy('');
  };

  const invite = async (entry: WaitlistEntry) => {
    setBusy(entry.id);
    const answer = await readReply(
      fetch(`/api/leather-waitlist/${encodeURIComponent(entry.id)}/invite`, { method: 'POST', headers: getAdminAuthHeaders() })
    );
    if (answer.ok) showToast?.(`${entry.name} is invited. Their place is saved for ${INVITE_HOURS} hours.`);
    else showToast?.(whyNotSent(answer, 'The invitation wasn’t sent. Check your connection and try again.'), 'error');
    await load();
    setBusy('');
  };

  const remove = async (entry: WaitlistEntry) => {
    const saved = entry.status === 'invited' ? ' Their invitation will stop working.' : '';
    if (!window.confirm(`Take ${entry.name} off the waitlist?${saved}`)) return;
    setBusy(entry.id);
    const answer = await readReply(fetch(`/api/leather-waitlist/${encodeURIComponent(entry.id)}`, { method: 'DELETE', headers: getAdminAuthHeaders() }));
    if (answer.ok) showToast?.(`${entry.name} is off the waitlist`);
    else showToast?.(whyNotSaved(answer, NOT_SAVED), 'error');
    await load();
    setBusy('');
  };

  const waiting = desk?.waitlist.filter((entry) => entry.status === 'waiting').length || 0;

  return (
    <section className="bg-white rounded-2xl border border-stone-200/70 overflow-hidden" data-testid="preorder-desk">
      <div className="px-5 sm:px-6 py-4 border-b border-stone-100">
        <h2 className="text-[17px] font-semibold text-stone-900">Preorders and waitlist</h2>
        <p className="text-[13px] text-stone-500 mt-0.5">
          Turn preorders on for a bag with its pencil button above. Customers pay half, and each preorder is in Orders. A place opens when you ship it, hand it over or delete the order.
        </p>
      </div>

      {loadFailed && (
        <div className="px-5 sm:px-6 py-5 flex flex-wrap items-center gap-3" role="alert">
          <p className="text-[14px] text-red-700">Preorders couldn’t be loaded. Check your connection and try again.</p>
          <button type="button" onClick={() => void load()} className="min-h-[44px] px-3 rounded-lg border border-stone-300 bg-white text-[14px] hover:bg-stone-50">Try again</button>
        </div>
      )}
      {!desk && !loadFailed && <p className="px-6 py-8 text-[14px] text-stone-500">Loading…</p>}

      {desk && (
        <>
          <div className="px-5 sm:px-6 py-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <div>
              <p className="text-[15px] font-medium text-stone-900" data-testid="preorder-count">{desk.taken} of {desk.limit} places taken</p>
              <p className="text-[13px] text-stone-600">
                {desk.held > 0 && `${desk.held} saved for ${desk.held === 1 ? 'an invited or paying customer' : 'invited or paying customers'}. `}
                {desk.free === 0
                  ? 'New customers join the waitlist.'
                  : waiting > 0
                    ? `${desk.free === 1 ? '1 place is' : `${desk.free} places are`} open for the waitlist. Invite the next person.`
                    : `${desk.free === 1 ? '1 place is' : `${desk.free} places are`} open.`}
              </p>
            </div>
            {limitDraft === null ? (
              <button type="button" onClick={() => { setError(''); setLimitDraft(String(desk.limit)); }} className="min-h-[44px] px-4 rounded-lg border border-stone-300 bg-white text-[14px] hover:bg-stone-50" data-testid="preorder-limit-change">
                Change the limit
              </button>
            ) : (
              <form onSubmit={saveLimit} className="flex flex-wrap items-end gap-2">
                <label className="block">
                  <span className="block text-[13px] text-stone-600 mb-1">Preorders at a time</span>
                  <input autoFocus inputMode="numeric" value={limitDraft} onChange={(e) => setLimitDraft(e.target.value)} className="w-28 min-h-[44px] px-3 rounded-lg border border-stone-300 bg-white text-[15px]" data-testid="preorder-limit" />
                </label>
                <button type="submit" disabled={busy !== ''} className="min-h-[44px] px-4 rounded-lg bg-[#241812] text-[#F2EBE0] text-[14px] font-medium hover:bg-[#3a281d] disabled:opacity-60">Save</button>
                <button type="button" onClick={() => setLimitDraft(null)} className="min-h-[44px] px-3 rounded-lg text-[14px] text-stone-700 hover:bg-stone-100">Cancel</button>
              </form>
            )}
            {error && <p className="w-full text-[14px] text-red-700" role="alert">{error}</p>}
          </div>

          {desk.waitlist.length === 0 ? (
            <p className="px-5 sm:px-6 py-6 text-[14px] text-stone-500">Nobody is on the waitlist.</p>
          ) : (
            <>
              <h3 className="px-5 sm:px-6 pt-4 text-[14px] font-medium text-stone-900">Waitlist, {people(desk.waitlist.length)}</h3>
              <ol className="divide-y divide-stone-100">
                {desk.waitlist.map((entry, i) => {
                  const invited = entry.status === 'invited' && !entry.inviteRanOut;
                  return (
                    <li key={entry.id} className="px-5 sm:px-6 py-4 flex flex-wrap items-center gap-x-4 gap-y-3" data-testid="waitlist-row">
                      <span className="w-6 text-[14px] text-stone-500 tabular-nums">{i + 1}</span>
                      <div className="flex-1 min-w-[180px]">
                        <p className="text-[15px] font-medium text-stone-900">{entry.name}</p>
                        <p className="text-[13px] text-stone-600 break-all">{entry.email}</p>
                        <p className="text-[13px] text-stone-600">{entry.bagName}</p>
                        <p className={`text-[13px] ${invited ? 'text-emerald-800' : entry.inviteRanOut ? 'text-[#92400E]' : 'text-stone-500'}`}>{turnLine(entry)}</p>
                      </div>
                      <div className="flex gap-2">
                        {!invited && (
                          <button type="button" onClick={() => invite(entry)} disabled={busy !== '' || desk.free < 1} className="min-h-[44px] px-4 rounded-lg bg-[#241812] text-[#F2EBE0] text-[14px] font-medium hover:bg-[#3a281d] disabled:opacity-40" data-testid="waitlist-invite">
                            {busy === entry.id ? 'Working…' : entry.inviteRanOut ? 'Invite again' : 'Invite'}
                          </button>
                        )}
                        <button type="button" onClick={() => remove(entry)} disabled={busy !== ''} className="min-h-[44px] px-3 rounded-lg text-[14px] text-red-700 hover:bg-red-50 disabled:opacity-40" aria-label={`Take ${entry.name} off the waitlist`}>
                          Remove
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </>
          )}
        </>
      )}
    </section>
  );
}
