import React, { useState } from 'react';
import { Printer, X } from 'lucide-react';

/**
 * A printable card for the market table: logo, a QR code that opens the shop,
 * and the Instagram handle. Prints four to a letter page with cut lines.
 */
const SITE = 'https://hookandchain.co';

const TARGETS = {
  shop: { label: 'The shop', path: '/boutique', line: 'Shop every bag online' },
  custom: { label: 'Custom order', path: '/commission', line: 'Design your own bag' },
  markets: { label: 'Market dates', path: '/find-us', line: 'See where we’ll be next' }
} as const;

type TargetKey = keyof typeof TARGETS;

export function qrTargetUrl(key: TargetKey): string {
  return `${SITE}${TARGETS[key].path}?utm_source=market_card`;
}

function cardHtml(key: TargetKey, qrSvg: string, logoSrc: string): string {
  const t = TARGETS[key];
  return `<div class="card">
  ${logoSrc ? `<img class="logo" src="${logoSrc}" alt="Hook &amp; Chain">` : '<p class="line">Hook &amp; Chain</p>'}
  <p class="line">${t.line}</p>
  <div class="qr">${qrSvg}</div>
  <p class="url">hookandchain.co${t.path}</p>
  <p class="small">Crocheted by hand in Dallas. Sold out? We can make it again.</p>
  <p class="ig">Instagram @hook_an_chain</p>
</div>`;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => resolve('');
    reader.readAsDataURL(blob);
  });
}

/**
 * Opens the print window straight away (so pop-up blockers allow it), then fills it
 * with the QR code and logo written into the page, so nothing has to load inside it.
 */
function printSheet(key: TargetKey): boolean {
  const win = window.open('', '_blank', 'width=900,height=1100');
  if (!win) return false;
  win.document.write('<p style="font:16px Georgia,serif;padding:40px">Preparing your cards…</p>');
  void (async () => {
    const qrUrl = `/api/qr-code?format=svg&size=600&url=${encodeURIComponent(qrTargetUrl(key))}`;
    const [qrSvg, logoSrc] = await Promise.all([
      fetch(qrUrl).then((r) => (r.ok ? r.text() : '')).catch(() => ''),
      fetch('/brand/wordmark.png').then((r) => (r.ok ? r.blob() : null)).then((b) => (b ? blobToDataUrl(b) : '')).catch(() => '')
    ]);
    if (!qrSvg.includes('<svg')) {
      win.document.body.innerHTML = '<p style="font:16px Georgia,serif;padding:40px">The QR code couldn’t be made. Close this window and try again.</p>';
      return;
    }
    writeSheet(win, cardHtml(key, qrSvg.replace(/<\?xml[^>]*>/, ''), logoSrc));
  })();
  return true;
}

function writeSheet(win: Window, card: string) {
  win.document.open();
  win.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Hook &amp; Chain market cards</title>
<style>
  @page { size: letter; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #fff; color: #1C1814; font-family: Georgia, 'Times New Roman', serif; }
  .sheet { width: 8.5in; height: 11in; display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; }
  .card { border: 1px dashed #c9bfae; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 0.35in; background: #F5F0E8; }
  .logo { width: 2.4in; height: auto; }
  .line { font-size: 20pt; margin: 0.18in 0 0.12in; }
  .qr { width: 2.2in; height: 2.2in; background: #fff; padding: 0.06in; }
  .qr svg { width: 100%; height: 100%; display: block; }
  .url { font-family: Helvetica, Arial, sans-serif; font-size: 10pt; letter-spacing: .04em; margin: 0.1in 0 0; }
  .small { font-size: 10.5pt; color: #4A4037; margin: 0.12in 0 0; max-width: 3in; line-height: 1.35; }
  .ig { font-family: Helvetica, Arial, sans-serif; font-size: 9pt; letter-spacing: .08em; color: #7A5D33; margin: 0.08in 0 0; }
  @media screen { body { background: #ddd; } .sheet { margin: 20px auto; box-shadow: 0 2px 12px rgba(0,0,0,.15); } }
  @media print { .card { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
</style></head><body><div class="sheet">${card}${card}${card}${card}</div>
</body></html>`);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 300);
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export default function MarketQrCard({ isOpen, onClose }: Props) {
  const [target, setTarget] = useState<TargetKey>('shop');
  const [blocked, setBlocked] = useState(false);
  if (!isOpen) return null;
  const t = TARGETS[target];
  const qrSrc = `/api/qr-code?format=svg&size=480&url=${encodeURIComponent(qrTargetUrl(target))}`;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="qr-card-title" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 max-h-[92dvh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 id="qr-card-title" className="font-serif text-xl text-stone-900">Market QR card</h3>
          <button type="button" onClick={onClose} className="w-10 h-10 rounded-full border border-stone-200 flex items-center justify-center hover:bg-stone-100" aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <fieldset>
          <legend className="text-[13px] font-medium text-stone-800 mb-2">Where should the code go?</legend>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(TARGETS) as TargetKey[]).map((k) => (
              <label key={k} className={`min-h-[44px] px-2 py-2 rounded-lg border text-[13px] text-center cursor-pointer flex items-center justify-center ${target === k ? 'border-[#7A5D33] bg-[#7A5D33]/5 ring-1 ring-[#7A5D33]' : 'border-stone-200'}`}>
                <input type="radio" name="qr-target" className="sr-only" checked={target === k} onChange={() => setTarget(k)} />
                {TARGETS[k].label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-5 mx-auto w-full max-w-[260px] bg-[#F5F0E8] border border-stone-200 p-5 text-center" data-testid="qr-card-preview">
          <img src="/brand/wordmark.png" alt="Hook & Chain" className="w-40 mx-auto h-auto" />
          <p className="font-serif text-[18px] text-[#1C1814] mt-3">{t.line}</p>
          <img src={qrSrc} alt={`QR code for hookandchain.co${t.path}`} className="w-36 h-36 mx-auto mt-3 bg-white p-1" />
          <p className="text-[11px] tracking-wide text-[#1C1814] mt-2">hookandchain.co{t.path}</p>
          <p className="text-[11px] text-[#4A4037] mt-2 leading-snug">Crocheted by hand in Dallas. Sold out? We can make it again.</p>
          <p className="text-[10px] tracking-wider text-[#7A5D33] mt-1">Instagram @hook_an_chain</p>
        </div>

        <button
          type="button"
          data-testid="print-qr-cards"
          onClick={() => setBlocked(!printSheet(target))}
          className="mt-5 w-full min-h-[48px] rounded-xl bg-[#1C1814] hover:bg-[#7A5D33] text-[#F5F0E8] text-sm font-medium flex items-center justify-center gap-2"
        >
          <Printer size={16} /> Print 4 cards on one page
        </button>
        {blocked && (
          <p className="mt-2 text-[13px] text-rose-700">Your browser blocked the print window. Allow pop-ups for this site and try again.</p>
        )}
        <p className="mt-3 text-[12px] text-stone-500 leading-relaxed">
          Prints on regular letter paper with cut lines. Card stock works best. Try scanning the preview with your phone camera first.
        </p>
      </div>
    </div>
  );
}
