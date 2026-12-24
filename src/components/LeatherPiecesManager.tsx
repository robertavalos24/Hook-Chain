import { photoAtWidth } from '../utils/cloudinary';
import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Pencil, Trash2, Eye, EyeOff, Sparkles, X } from 'lucide-react';
import { NOT_SAVED, readReply, whyNotSaved } from '../lib/studioSave';
import { getAdminAuthHeaders } from './OrderPaymentActions';
import { HoldDepositForm, HoldDepositLine, mayEndHold } from './HoldDepositBox';
import LeatherReviewAsk from './LeatherReviewAsk';
import { shrinkPhoto } from '../lib/shrinkPhoto';
import { PREORDER_DEPOSIT_PERCENT, formatReadyDate, takesPreorders } from '../lib/preorders';
import {
  LEATHER_MAX_PHOTOS,
  LEATHER_QUICK_STATUSES,
  LEATHER_STATUS_LABEL,
  formatLeatherPrice,
  leatherEarnings,
  hasWhiteBackground,
  whiteBackgroundUrl,
  type LeatherPiece,
  type LeatherStatus
} from '../lib/leatherPieces';

type Draft = {
  id?: string;
  name: string;
  size: string;
  colour: string;
  details: string;
  price: string;
  photos: string[];
  status: LeatherStatus;
  /** The status when the form was opened, so saving other changes can't undo a sale made meanwhile. */
  statusSeen?: LeatherStatus;
  visible: boolean;
  sortOrder: string;
  preorder: boolean;
  preorderReady: string;
  cost: string;
  hours: string;
};

const EMPTY: Draft = { name: '', size: '', colour: '', details: '', price: '', photos: [], status: 'available', visible: true, sortOrder: '0', preorder: false, preorderReady: '', cost: '', hours: '' };

const field =
  'w-full min-h-[44px] px-3 rounded-lg border border-stone-300 bg-white text-[15px] text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#8E4F2B]/40 focus:border-[#8E4F2B]';

/** Cloudinary makes background-removed versions on first request; wait until it's ready. */
async function waitForImage(url: string, tries = 20): Promise<boolean> {
  for (let i = 0; i < tries; i++) {
    const ok = await new Promise<boolean>((resolve) => {
      const img = new Image();
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = `${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}`;
    });
    if (ok) return true;
    await new Promise((r) => setTimeout(r, 6000));
  }
  return false;
}

const dollars = (n: number) => `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

/** "Cost $120, 14 hours. You keep $980, about $70 an hour." */
function makingLine(p: LeatherPiece): string {
  const hours = p.hours == null ? '' : `${p.hours} ${p.hours === 1 ? 'hour' : 'hours'}`;
  if (p.cost == null) return hours ? `${hours} to stitch, no cost added yet` : 'No cost or hours added yet';
  const { kept, perHour } = leatherEarnings(p.price, p.cost, p.hours);
  const result = kept! < 0 ? `That is ${dollars(-kept!)} more than its price` : `You keep ${dollars(kept!)}`;
  return `Cost ${dollars(p.cost)}${hours ? `, ${hours}` : ''}. ${result}${perHour !== null && perHour >= 0 ? `, about ${dollars(Math.round(perHour))} an hour` : ''}.`;
}

/** Add, price and edit the leather bags shown on hookandchain.co/leather. */
export default function LeatherPiecesManager({
  showToast,
  focusId,
  onOrderUpdated
}: {
  showToast?: (msg: string, type?: 'success' | 'error') => void;
  /** The bag picked in the studio search: scrolled to and outlined. */
  focusId?: string | null;
  /** Called with the saved order after its buyer is asked for a review. */
  onOrderUpdated?: (order: any) => void;
}) {
  const [list, setList] = useState<LeatherPiece[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadEnabled, setUploadEnabled] = useState(false);
  const [preparing, setPreparing] = useState<string | null>(null);
  const [pasteUrl, setPasteUrl] = useState('');
  const [error, setError] = useState('');
  const [savingStatusId, setSavingStatusId] = useState<string | null>(null);
  /** The bag whose "who is it for" box is open. */
  const [holdingId, setHoldingId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Set when the list could not be read, so the screen never calls that "no leather bags yet".
  const [loadFailed, setLoadFailed] = useState(false);

  const load = async () => {
    const answer = await readReply(fetch('/api/leather-pieces', { headers: getAdminAuthHeaders() }));
    const found = answer.ok && Array.isArray(answer.body?.data) ? (answer.body.data as LeatherPiece[]) : null;
    setLoadFailed(!found);
    // A list that could not be read again keeps what is already on screen.
    setList((shown) => found || shown || []);
  };

  useEffect(() => {
    load();
    fetch('/api/admin/upload-photo/status', { headers: getAdminAuthHeaders() })
      .then((r) => (r.ok ? r.json() : { enabled: false }))
      .then((d) => setUploadEnabled(Boolean(d?.enabled)))
      .catch(() => setUploadEnabled(false));
  }, []);

  const listReady = list !== null;
  useEffect(() => {
    if (focusId && listReady) document.getElementById(`leather-row-${focusId}`)?.scrollIntoView({ block: 'center' });
  }, [focusId, listReady]);

  const startNew = () => {
    setError('');
    setPasteUrl('');
    setDraft({ ...EMPTY });
  };
  const startEdit = (p: LeatherPiece) => {
    setError('');
    setPasteUrl('');
    setDraft({
      id: p.id,
      name: p.name,
      size: p.size || '',
      colour: p.colour || '',
      details: p.details || '',
      price: String(p.price ?? ''),
      photos: [...(p.photos || [])],
      status: p.status,
      statusSeen: p.status,
      visible: p.visible !== false,
      sortOrder: String(p.sortOrder ?? 0),
      preorder: p.preorder === true,
      preorderReady: p.preorderReady || '',
      cost: String(p.cost ?? ''),
      hours: String(p.hours ?? '')
    });
  };

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));

  const addPhoto = (url: string) => {
    const u = url.trim();
    if (!/^https:\/\//i.test(u)) {
      setError('Photo links should start with https://');
      return;
    }
    setDraft((d) => (d && !d.photos.includes(u) && d.photos.length < LEATHER_MAX_PHOTOS ? { ...d, photos: [...d.photos, u] } : d));
    setPasteUrl('');
    setError('');
  };

  const onPickFile = async (file?: File) => {
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const dataUrl = await shrinkPhoto(file);
      const answer = await readReply(
        fetch('/api/admin/upload-photo', {
          method: 'POST',
          headers: getAdminAuthHeaders(),
          body: JSON.stringify({ dataUrl, folder: 'leather' })
        })
      );
      // The shop says in its own plain words why it can't take a photo.
      if (answer.ok && answer.body.url) addPhoto(String(answer.body.url));
      else setError(answer.body?.error || 'The photo didn’t upload. Check your connection and try again.');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const makeWhite = async (url: string) => {
    const white = whiteBackgroundUrl(url);
    if (white === url) {
      setError('The white background only works on photos stored in your Cloudinary.');
      return;
    }
    setError('');
    setPreparing(url);
    const ready = await waitForImage(white);
    setPreparing(null);
    if (!ready) {
      setError('Cloudinary is still working on that one. Try the button again in a minute.');
      return;
    }
    setDraft((d) => (d ? { ...d, photos: d.photos.map((p) => (p === url ? white : p)) } : d));
  };

  const movePhoto = (i: number, dir: -1 | 1) =>
    setDraft((d) => {
      if (!d) return d;
      const j = i + dir;
      if (j < 0 || j >= d.photos.length) return d;
      const photos = [...d.photos];
      [photos[i], photos[j]] = [photos[j], photos[i]];
      return { ...d, photos };
    });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const held = list?.find((p) => p.id === draft.id)?.deposit;
    if (draft.status !== draft.statusSeen && draft.status !== 'on-hold' && !mayEndHold(held)) return;
    setSaving(true);
    setError('');
    const answer = await readReply(
      fetch('/api/leather-pieces', {
        method: 'POST',
        headers: getAdminAuthHeaders(),
        body: JSON.stringify({ ...draft, sortOrder: Number(draft.sortOrder) || 0, statusSeen: draft.statusSeen })
      })
    );
    if (answer.ok) {
      setDraft(null);
      showToast?.(draft.id ? 'Leather bag updated' : 'Leather bag added');
      void load();
    } else {
      setError(whyNotSaved(answer, 'The leather bag wasn’t saved. Check your connection and try again.'));
    }
    setSaving(false);
  };

  const remove = async (p: LeatherPiece) => {
    if (!mayEndHold(p.deposit)) return;
    if (!window.confirm(`Remove “${p.name}” from the leather page? This can’t be undone.${p.soldOrderId && p.cost ? ' It has sold, so its cost would also leave your bookkeeping. To keep the cost, hide the bag instead.' : ''}`)) return;
    const answer = await readReply(
      fetch(`/api/leather-pieces/${encodeURIComponent(p.id)}`, { method: 'DELETE', headers: getAdminAuthHeaders() })
    );
    if (answer.ok) {
      showToast?.('Leather bag removed');
      void load();
    } else showToast?.(whyNotSaved(answer, 'The leather bag wasn’t removed. Check your connection and try again.'), 'error');
  };

  const changeStatus = async (p: LeatherPiece, status: LeatherStatus) => {
    if (p.status === status || savingStatusId || !mayEndHold(p.deposit)) return;
    setHoldingId(null);
    setSavingStatusId(p.id);
    const answer = await readReply(
      fetch('/api/leather-pieces', {
        method: 'POST',
        headers: getAdminAuthHeaders(),
        body: JSON.stringify({ ...p, status })
      })
    );
    if (answer.ok) {
      await load();
      // An open edit form must not put the old status back when it is saved.
      setDraft((d) => (d && d.id === p.id ? { ...d, status, statusSeen: status } : d));
      showToast?.(`${p.name} is now marked ${LEATHER_STATUS_LABEL[status].toLowerCase()}`);
    } else showToast?.(whyNotSaved(answer, NOT_SAVED), 'error');
    setSavingStatusId(null);
  };

  const toggleVisible = async (p: LeatherPiece) => {
    const answer = await readReply(
      fetch('/api/leather-pieces', {
        method: 'POST',
        headers: getAdminAuthHeaders(),
        body: JSON.stringify({ ...p, visible: p.visible === false, statusSeen: p.status })
      })
    );
    if (answer.ok) void load();
    else showToast?.(NOT_SAVED, 'error');
  };

  return (
    <section className="bg-white rounded-2xl border border-stone-200/70 overflow-hidden" data-testid="leather-pieces">
      <div className="px-5 sm:px-6 py-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold text-stone-900">Leather bags and prices</h2>
          <p className="text-[13px] text-stone-500 mt-0.5">What shows on hookandchain.co/leather. Hidden bags stay here and don’t show on the site.</p>
        </div>
        {!draft && (
          <button type="button" onClick={startNew} className="min-h-[44px] px-4 rounded-lg bg-[#241812] text-[#F2EBE0] text-[14px] font-medium hover:bg-[#3a281d]" data-testid="leather-add">
            Add a leather bag
          </button>
        )}
      </div>

      {draft && (
        <form onSubmit={save} className="px-5 sm:px-6 py-5 border-b border-stone-100 bg-stone-50/60 space-y-4" data-testid="leather-form">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-semibold text-stone-900">{draft.id ? 'Edit leather bag' : 'New leather bag'}</h3>
            <button type="button" onClick={() => setDraft(null)} className="p-2 rounded-lg text-stone-500 hover:bg-stone-200/60" aria-label="Close without saving">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-[13px] text-stone-600 mb-1">Name</span>
              <input className={field} value={draft.name} onChange={(e) => set('name', e.target.value)} placeholder="The Dallas top handle" data-testid="leather-name" />
            </label>
            <label className="block">
              <span className="block text-[13px] text-stone-600 mb-1">Price (US dollars)</span>
              <input className={field} inputMode="decimal" value={draft.price} onChange={(e) => set('price', e.target.value)} placeholder="450" data-testid="leather-price" />
            </label>
            <label className="block">
              <span className="block text-[13px] text-stone-600 mb-1">Size</span>
              <input className={field} value={draft.size} onChange={(e) => set('size', e.target.value)} placeholder="25 cm" />
            </label>
            <label className="block">
              <span className="block text-[13px] text-stone-600 mb-1">Colour</span>
              <input className={field} value={draft.colour} onChange={(e) => set('colour', e.target.value)} placeholder="Caramel" />
            </label>
            <label className="block">
              <span className="block text-[13px] text-stone-600 mb-1">Status</span>
              <select className={field} value={draft.status} onChange={(e) => set('status', e.target.value as LeatherStatus)}>
                {(Object.keys(LEATHER_STATUS_LABEL) as LeatherStatus[]).map((s) => (
                  <option key={s} value={s}>{LEATHER_STATUS_LABEL[s]}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-[13px] text-stone-600 mb-1">Order on the page (lower shows first)</span>
              <input className={field} inputMode="numeric" value={draft.sortOrder} onChange={(e) => set('sortOrder', e.target.value)} />
            </label>
          </div>
          <fieldset className="rounded-lg border border-stone-200 bg-white p-4">
            <legend className="px-1 text-[13px] font-medium text-stone-800">Only you see this</legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="block text-[13px] text-stone-600 mb-1">What it cost you (US dollars)</span>
                <input className={field} inputMode="decimal" value={draft.cost} onChange={(e) => set('cost', e.target.value)} placeholder="Leather, lining, hardware, thread" data-testid="leather-cost" />
              </label>
              <label className="block">
                <span className="block text-[13px] text-stone-600 mb-1">Hours to stitch</span>
                <input className={field} inputMode="decimal" value={draft.hours} onChange={(e) => set('hours', e.target.value)} placeholder="12.5" data-testid="leather-hours" />
              </label>
            </div>
            <p className="mt-2 text-[13px] text-stone-500">When the bag sells, its cost comes off your profit in bookkeeping. Your hours don’t.</p>
          </fieldset>
          <label className="block">
            <span className="block text-[13px] text-stone-600 mb-1">Details (leather, hardware, what’s included)</span>
            <textarea className={`${field} py-2 min-h-[88px]`} value={draft.details} onChange={(e) => set('details', e.target.value)} placeholder="Grained calf leather, silver turn-lock, key charm and scarf included." />
          </label>

          <div>
            <span className="block text-[13px] text-stone-600 mb-2">Photos (the first one is the main photo)</span>
            {draft.photos.length > 0 && (
              <ul className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
                {draft.photos.map((url, i) => (
                  <li key={url} className="rounded-lg border border-stone-200 bg-white overflow-hidden">
                    <img src={photoAtWidth(url, 800)} alt="" className="w-full aspect-[4/5] object-contain bg-white" />
                    <div className="p-2 flex flex-wrap gap-1.5">
                      {!hasWhiteBackground(url) && (
                        <button type="button" onClick={() => makeWhite(url)} disabled={preparing !== null} className="min-h-[36px] px-2 rounded-md bg-stone-100 text-[12px] text-stone-800 inline-flex items-center gap-1 hover:bg-stone-200 disabled:opacity-50">
                          <Sparkles className="w-3.5 h-3.5" />
                          {preparing === url ? 'Working…' : 'White background'}
                        </button>
                      )}
                      <button type="button" onClick={() => movePhoto(i, -1)} disabled={i === 0} className="min-h-[36px] px-2 rounded-md bg-stone-100 text-[12px] disabled:opacity-40" aria-label="Move photo earlier">←</button>
                      <button type="button" onClick={() => movePhoto(i, 1)} disabled={i === draft.photos.length - 1} className="min-h-[36px] px-2 rounded-md bg-stone-100 text-[12px] disabled:opacity-40" aria-label="Move photo later">→</button>
                      <button type="button" onClick={() => set('photos', draft.photos.filter((p) => p !== url))} className="min-h-[36px] px-2 rounded-md bg-stone-100 text-[12px] text-red-700" aria-label="Remove photo">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {draft.photos.length < LEATHER_MAX_PHOTOS && (
              <div className="flex flex-col sm:flex-row gap-2">
                {uploadEnabled && (
                  <>
                    <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onPickFile(e.target.files?.[0])} />
                    <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="min-h-[44px] px-4 rounded-lg border border-stone-300 bg-white text-[14px] inline-flex items-center justify-center gap-2 hover:bg-stone-50 disabled:opacity-60">
                      <ImagePlus className="w-4 h-4" />
                      {uploading ? 'Uploading…' : 'Upload a photo'}
                    </button>
                  </>
                )}
                <input className={`${field} flex-1`} value={pasteUrl} onChange={(e) => setPasteUrl(e.target.value)} placeholder="or paste a photo link (https://res.cloudinary.com/…)" data-testid="leather-photo-url" />
                <button type="button" onClick={() => addPhoto(pasteUrl)} disabled={!pasteUrl.trim()} className="min-h-[44px] px-4 rounded-lg bg-stone-200 text-[14px] text-stone-900 hover:bg-stone-300 disabled:opacity-50" data-testid="leather-photo-add">
                  Add photo
                </button>
              </div>
            )}
          </div>

          <label className="inline-flex items-center gap-2.5 min-h-[44px] text-[14px] text-stone-800">
            <input type="checkbox" checked={draft.visible} onChange={(e) => set('visible', e.target.checked)} className="w-4 h-4 accent-[#8E4F2B]" />
            Show on the leather page
          </label>

          <div className="rounded-lg border border-stone-200 bg-white p-4">
            <label className="inline-flex items-center gap-2.5 min-h-[44px] text-[14px] font-medium text-stone-800">
              <input type="checkbox" checked={draft.preorder} onChange={(e) => set('preorder', e.target.checked)} className="w-4 h-4 accent-[#8E4F2B]" data-testid="leather-preorder-toggle" />
              Take preorders
            </label>
            <p className="text-[13px] text-stone-600">Customers pay {PREORDER_DEPOSIT_PERCENT}% now for one made for them, and the rest when it’s ready. This works even when this bag is sold or on hold.</p>
            {draft.preorder && (
              <label className="block mt-3 max-w-xs">
                <span className="block text-[13px] text-stone-600 mb-1">Ready around</span>
                <input type="date" className={field} value={draft.preorderReady} onChange={(e) => set('preorderReady', e.target.value)} data-testid="leather-preorder-ready" />
                <span className="block mt-1 text-[13px] text-stone-500">Shoppers see this date before they order. Preorders stop on that day unless you move it.</span>
              </label>
            )}
          </div>

          {error && <p className="text-[14px] text-red-700" role="alert">{error}</p>}
          <div className="flex gap-3">
            <button type="submit" disabled={saving} className="min-h-[44px] px-5 rounded-lg bg-[#241812] text-[#F2EBE0] text-[14px] font-medium hover:bg-[#3a281d] disabled:opacity-60" data-testid="leather-save">
              {saving ? 'Saving…' : draft.id ? 'Save changes' : 'Add bag'}
            </button>
            <button type="button" onClick={() => setDraft(null)} className="min-h-[44px] px-4 rounded-lg text-[14px] text-stone-700 hover:bg-stone-200/60">
              Cancel
            </button>
          </div>
        </form>
      )}

      {list !== null && loadFailed && (
        <div className="px-5 sm:px-6 py-5 flex flex-wrap items-center gap-3" role="alert">
          <p className="text-[14px] text-red-700">Your leather bags couldn’t be loaded. Check your connection and try again.</p>
          <button type="button" onClick={() => void load()} className="min-h-[40px] px-3 rounded-lg border border-stone-300 bg-white text-[14px] hover:bg-stone-50">
            Try again
          </button>
        </div>
      )}
      {list === null ? (
        <p className="px-6 py-8 text-[14px] text-stone-500">Loading…</p>
      ) : list.length === 0 ? (
        loadFailed ? null : (
          <p className="px-6 py-8 text-[14px] text-stone-500">No leather bags yet. Add one with a price and photos and it shows on the leather page straight away.</p>
        )
      ) : (
        <ul className="divide-y divide-stone-100">
          {list.map((p) => (
            <li
              key={p.id}
              id={`leather-row-${p.id}`}
              className={`px-5 sm:px-6 py-4 flex flex-wrap items-center gap-x-4 gap-y-3 ${p.id === focusId ? 'bg-[#EFE5D3]/50' : ''}`}
              data-testid="leather-row"
            >
              <div className="w-16 h-20 rounded-md bg-stone-100 overflow-hidden shrink-0">
                {p.photos?.[0] && <img src={photoAtWidth(p.photos[0], 400)} alt="" className="w-full h-full object-contain bg-white" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[15px] font-medium text-stone-900 sm:truncate">{p.name}</p>
                <p className="text-[13px] text-stone-500 sm:truncate">
                  {[p.size, p.colour, LEATHER_STATUS_LABEL[p.status]].filter(Boolean).join(', ')}
                  {p.visible === false && ', hidden'}
                </p>
                {p.preorder && (
                  <p className={`text-[13px] ${takesPreorders(p) ? 'text-emerald-800' : 'text-[#92400E]'}`} data-testid="leather-preorder-line">
                    {takesPreorders(p) ? `Taking preorders, ready around ${formatReadyDate(p.preorderReady)}` : 'Preorders stopped: the ready date has come. Edit the bag to move it.'}
                  </p>
                )}
                <p className="sm:hidden mt-0.5 text-[15px] font-semibold text-stone-900 tabular-nums">{formatLeatherPrice(p.price)}</p>
              </div>
              <p className="hidden sm:block text-[15px] font-semibold text-stone-900 tabular-nums">{formatLeatherPrice(p.price)}</p>
              <div className="flex gap-1">
                <button type="button" onClick={() => toggleVisible(p)} className="p-2.5 rounded-lg text-stone-600 hover:bg-stone-100" aria-label={p.visible === false ? `Show ${p.name} on the site` : `Hide ${p.name} from the site`}>
                  {p.visible === false ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
                <button type="button" onClick={() => startEdit(p)} className="p-2.5 rounded-lg text-stone-600 hover:bg-stone-100" aria-label={`Edit ${p.name}`}>
                  <Pencil className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => remove(p)} className="p-2.5 rounded-lg text-red-700 hover:bg-red-50" aria-label={`Remove ${p.name}`}>
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <p className="w-full sm:pl-20 text-[13px] text-stone-600" data-testid="leather-making">{makingLine(p)}</p>
              <div className="w-full sm:pl-20 flex gap-2" role="group" aria-label={`Status of ${p.name}`}>
                {LEATHER_QUICK_STATUSES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => (s === 'on-hold' && p.status !== s ? setHoldingId(p.id) : changeStatus(p, s))}
                    disabled={savingStatusId !== null}
                    aria-pressed={p.status === s}
                    className={`flex-1 sm:flex-none min-h-[44px] px-4 rounded-lg border text-[14px] transition-colors disabled:opacity-60 ${
                      p.status !== s
                        ? 'bg-white border-stone-300 text-stone-700 hover:bg-stone-50'
                        : s === 'available'
                          ? 'bg-[#F0FDF4] border-emerald-700 text-emerald-900 font-medium'
                          : s === 'on-hold'
                            ? 'bg-amber-50 border-[#92400E] text-[#92400E] font-medium'
                            : 'bg-[#1C1917] border-[#1C1917] text-white font-medium'
                    }`}
                  >
                    {LEATHER_STATUS_LABEL[s]}
                  </button>
                ))}
              </div>
              {p.status === 'on-hold' && p.deposit && <HoldDepositLine pieceId={p.id} hold={p.deposit} onChanged={load} showToast={showToast} />}
              {p.status === 'on-hold' && !p.deposit && holdingId !== p.id && (
                <div className="w-full sm:pl-20">
                  <button type="button" onClick={() => setHoldingId(p.id)} className="min-h-[44px] text-[14px] text-[#8E4F2B] underline underline-offset-2" data-testid="hold-ask">
                    Ask for a deposit
                  </button>
                </div>
              )}
              {p.status === 'sold-out' && (
                <LeatherReviewAsk
                  piece={p}
                  onSent={async (order) => {
                    if (order) onOrderUpdated?.(order);
                    await load();
                  }}
                  showToast={showToast}
                />
              )}
              {holdingId === p.id && (
                <HoldDepositForm
                  key={p.id}
                  piece={p}
                  onClose={() => setHoldingId(null)}
                  onJustHold={p.status === 'on-hold' ? undefined : () => changeStatus(p, 'on-hold')}
                  onDone={async () => {
                    setHoldingId(null);
                    // An open edit form must not put the old status back when it is saved.
                    setDraft((d) => (d && d.id === p.id ? { ...d, status: 'on-hold', statusSeen: 'on-hold' } : d));
                    await load();
                  }}
                  showToast={showToast}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
