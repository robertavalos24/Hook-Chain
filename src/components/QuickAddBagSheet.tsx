import React, { useEffect, useRef, useState } from 'react';
import { Camera, X, ImagePlus } from 'lucide-react';
import { getAdminAuthHeaders } from './OrderPaymentActions';
import { formatMeasurements } from '../lib/bagDetails';
import { NOT_SAVED, readReply } from '../lib/studioSave';

export interface QuickBagFields {
  name: string;
  salePrice: number;
  photoUrl: string;
  imageUrl: string;
  photos: string[];
  description: string;
  measurements?: { width?: number; height?: number; depth?: number; handleDrop?: number };
  dimensions?: string;
  status: string;
  isDraft: boolean;
  isProductionReady: boolean;
  isHidden: boolean;
  stockQty: number;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (fields: QuickBagFields) => Promise<void> | void;
}

/** Shrink a phone photo to at most 1600px on its long side, as JPEG, before upload. */
function shrinkPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read that photo.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('That file is not a photo we can read. Try a JPEG or PNG.'));
      img.onload = () => {
        const max = 1600;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Could not prepare the photo.'));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

const field =
  'w-full min-h-[48px] px-3.5 py-2.5 text-[15px] bg-white border border-stone-300 rounded-md focus:outline-none focus:border-[#7A5D33] focus:ring-1 focus:ring-[#7A5D33]';
const label = 'block text-[13px] font-medium text-[#1C1814] mb-1';

/**
 * Add a ready-made bag in under a minute from a phone: photo, name, price, done.
 * Everything else can be filled in later in the full bag editor.
 */
export default function QuickAddBagSheet({ isOpen, onClose, onCreate }: Props) {
  const [uploadEnabled, setUploadEnabled] = useState<boolean | null>(null);
  const [preview, setPreview] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [model, setModel] = useState('');
  const [colour, setColour] = useState('');
  const [price, setPrice] = useState('');
  const [qty, setQty] = useState(1);
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [note, setNote] = useState('');
  const [publishNow, setPublishNow] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setPreview(''); setPhotoUrl(''); setModel(''); setColour(''); setPrice(''); setQty(1); setWidth(''); setHeight(''); setNote('');
    setPublishNow(true); setError(null); setSaving(false); setUploading(false);
    fetch('/api/admin/upload-photo/status', { headers: getAdminAuthHeaders() })
      .then((r) => (r.ok ? r.json() : { enabled: false }))
      .then((d) => setUploadEnabled(Boolean(d?.enabled)))
      .catch(() => setUploadEnabled(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const onPickFile = async (file?: File) => {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const dataUrl = await shrinkPhoto(file);
      setPreview(dataUrl);
      const answer = await readReply(
        fetch('/api/admin/upload-photo', {
          method: 'POST',
          headers: getAdminAuthHeaders(),
          body: JSON.stringify({ dataUrl })
        })
      );
      // The shop says in its own plain words why it can't take a photo.
      if (!answer.ok || !answer.body.url) throw new Error(answer.body?.error || 'The photo didn’t upload. Check your connection and try again.');
      setPhotoUrl(answer.body.url);
    } catch (err: any) {
      setPreview('');
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const name = [model.trim(), colour.trim()].filter(Boolean).join(' - ');
    const priceNum = Number(price);
    if (!model.trim()) return setError('Add the bag’s name, like “Chelsea”.');
    if (!(priceNum > 0)) return setError('Add a price above $0.');
    if (publishNow && !photoUrl.trim()) return setError('Add a photo before putting it on the shop, or save it as a draft.');
    if (photoUrl.trim() && !/^https:\/\//i.test(photoUrl.trim())) return setError('The photo link should start with https://');
    const measurements = {
      ...(Number(width) > 0 ? { width: Number(width) } : {}),
      ...(Number(height) > 0 ? { height: Number(height) } : {})
    };
    const url = photoUrl.trim();
    setSaving(true);
    try {
      await onCreate({
        name,
        salePrice: priceNum,
        photoUrl: url,
        imageUrl: url,
        photos: url ? [url] : [],
        description: note.trim(),
        ...(Object.keys(measurements).length ? { measurements, dimensions: formatMeasurements(measurements) } : {}),
        status: publishNow ? 'Available' : 'Draft',
        isDraft: !publishNow,
        isProductionReady: publishNow,
        isHidden: false,
        stockQty: Math.max(1, Math.min(99, Math.floor(qty) || 1))
      });
      onClose();
    } catch {
      setError(NOT_SAVED);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[99995] bg-[#1C1814]/45 flex items-end sm:items-center justify-center sm:p-6" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="quick-add-title">
      <form
        noValidate
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        data-testid="quick-add-bag-sheet"
        className="w-full sm:max-w-lg max-h-[94svh] bg-[#FCFAF6] rounded-t-xl sm:rounded-md shadow-2xl flex flex-col"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1C1814]/10">
          <h2 id="quick-add-title" className="font-serif text-[26px] text-[#1C1814]">Add a bag</h2>
          <button type="button" onClick={onClose} className="min-w-[44px] min-h-[44px] flex items-center justify-center text-stone-500 cursor-pointer" aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="px-5 py-5 space-y-5 overflow-y-auto">
          <div>
            <span className={label}>Photo</span>
            {preview || photoUrl ? (
              <div className="flex items-center gap-4">
                <img src={preview || photoUrl} alt="" className="w-24 h-28 object-cover rounded-md border border-stone-200" />
                <div className="space-y-2 text-[13px] text-[#4A4037]">
                  <p>{uploading ? 'Uploading…' : 'Looks good.'}</p>
                  <button type="button" onClick={() => { setPreview(''); setPhotoUrl(''); }} className="underline underline-offset-2 cursor-pointer">Use a different photo</button>
                </div>
              </div>
            ) : uploadEnabled ? (
              <>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  data-testid="quick-add-photo-input"
                  onChange={(e) => onPickFile(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="w-full min-h-[120px] border border-dashed border-[#7A5D33]/50 rounded-md bg-[#F5F0E8] flex flex-col items-center justify-center gap-2 text-[#1C1814] cursor-pointer"
                >
                  <Camera size={26} className="text-[#7A5D33]" />
                  <span className="text-[14px] font-medium">Take or choose a photo</span>
                </button>
              </>
            ) : (
              <div className="space-y-2">
                <input
                  type="url"
                  inputMode="url"
                  value={photoUrl}
                  onChange={(e) => setPhotoUrl(e.target.value)}
                  placeholder="https://res.cloudinary.com/…"
                  className={field}
                  data-testid="quick-add-photo-url"
                />
                <p className="text-[12px] text-[#6B5D4F] flex items-start gap-1.5">
                  <ImagePlus size={14} className="mt-0.5 shrink-0" />
                  {uploadEnabled === null ? 'Checking photo upload…' : 'Paste the photo’s link from Cloudinary. Taking photos here turns on once Cloudinary keys are added in Cloud Run.'}
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={label} htmlFor="qa-model">Bag</label>
              <input id="qa-model" value={model} onChange={(e) => setModel(e.target.value)} placeholder="Chelsea" className={field} data-testid="quick-add-model" />
            </div>
            <div>
              <label className={label} htmlFor="qa-colour">Colour</label>
              <input id="qa-colour" value={colour} onChange={(e) => setColour(e.target.value)} placeholder="Leopard" className={field} data-testid="quick-add-colour" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={label} htmlFor="qa-price">Price ($)</label>
              <input id="qa-price" type="number" inputMode="decimal" min="0" step="1" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="110" className={field} data-testid="quick-add-price" />
            </div>
            <div>
              <label className={label} htmlFor="qa-w">Width (in)</label>
              <input id="qa-w" type="number" inputMode="decimal" min="0" step="0.5" value={width} onChange={(e) => setWidth(e.target.value)} placeholder="10" className={field} />
            </div>
            <div>
              <label className={label} htmlFor="qa-h">Height (in)</label>
              <input id="qa-h" type="number" inputMode="decimal" min="0" step="0.5" value={height} onChange={(e) => setHeight(e.target.value)} placeholder="7" className={field} />
            </div>
          </div>

          <div>
            <span className={label} id="qa-qty-label">How many are ready?</span>
            <div className="flex items-center gap-3" role="group" aria-labelledby="qa-qty-label">
              <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="w-12 h-12 rounded-md border border-stone-300 bg-white text-xl" aria-label="One fewer" data-testid="quick-add-qty-minus">−</button>
              <span className="min-w-[2ch] text-center text-[17px] font-medium" data-testid="quick-add-qty" aria-live="polite">{qty}</span>
              <button type="button" onClick={() => setQty((q) => Math.min(99, q + 1))} className="w-12 h-12 rounded-md border border-stone-300 bg-white text-xl" aria-label="One more" data-testid="quick-add-qty-plus">+</button>
              <span className="text-[13px] text-stone-600">{qty > 1 ? `The shop sells ${qty}, then shows “Sold out”.` : 'Add more if you made several the same.'}</span>
            </div>
          </div>

          <div>
            <label className={label} htmlFor="qa-note">A line about it (optional)</label>
            <textarea id="qa-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Gold hardware, top handle" className={`${field} resize-none`} />
          </div>

          <fieldset className="grid grid-cols-2 gap-2" aria-label="Where it goes">
            {[
              { v: true, t: 'Put it on the shop', d: 'Shows right away' },
              { v: false, t: 'Save as draft', d: 'Only you can see it' }
            ].map((o) => (
              <label key={String(o.v)} className={`p-3 rounded-md border cursor-pointer ${publishNow === o.v ? 'border-[#7A5D33] bg-[#7A5D33]/5 ring-1 ring-[#7A5D33]' : 'border-stone-200 bg-white'}`}>
                <input type="radio" name="qa-publish" className="sr-only" checked={publishNow === o.v} onChange={() => setPublishNow(o.v)} />
                <span className="block text-[14px] font-medium text-[#1C1814]">{o.t}</span>
                <span className="block text-[12px] text-[#6B5D4F]">{o.d}</span>
              </label>
            ))}
          </fieldset>
        </div>

        <div className="px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1C1814]/10 space-y-2">
          {error && <p role="alert" className="text-[13px] text-red-800 bg-red-50 border border-red-200 rounded-md px-3 py-2">{error}</p>}
          <button
            type="submit"
            disabled={saving || uploading}
            data-testid="quick-add-save"
            className="w-full min-h-[52px] rounded-md bg-[#1C1814] hover:bg-[#7A5D33] text-[#F5F0E8] text-[15px] font-medium cursor-pointer disabled:opacity-50 transition-colors"
          >
            {saving ? 'Saving…' : publishNow ? 'Add to the shop' : 'Save draft'}
          </button>
        </div>
      </form>
    </div>
  );
}
