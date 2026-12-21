import React, { useEffect, useMemo, useState } from 'react';
import { Palette, Plus } from 'lucide-react';
import { yarnSurchargeFor } from '../lib/yarnPricing';

interface Props {
  materials: any[];
  onEdit: (material: any) => void;
  onAdd: () => void;
}

const isYarn = (m: any) => {
  if (!m) return false;
  const cat = String(m.category || '').toLowerCase();
  const yType = String(m.yarnType || '').toLowerCase();
  const name = String(m.name || '').trim().toLowerCase();
  if (!(cat === 'yarn' || yType.includes('yarn'))) return false;
  return !(name.startsWith('chelsea -') || name.startsWith('sam -') || name.includes('ready-made'));
};

/**
 * The yarn colours customers can pick on the custom order page.
 * Amounts aren't counted: every colour listed here can be ordered.
 */
export default function YarnColoursCard({ materials, onEdit, onAdd }: Props) {
  const yarns = useMemo(
    () => materials.filter(isYarn).sort((a, b) => String(a.name).localeCompare(String(b.name))),
    [materials]
  );
  // Two colours with the same name both show on the custom order page, which
  // confuses customers. Flag them here so one can be renamed or removed.
  const nameCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    yarns.forEach((y) => {
      const key = String(y.name || '').trim().toLowerCase();
      counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }, [yarns]);
  const hasDuplicateNames = Object.values(nameCounts).some((n) => n > 1);
  // Use the shop's own colour lookup so swatches match the custom order page.
  const [shopHex, setShopHex] = useState<Record<string, string>>({});
  useEffect(() => {
    let alive = true;
    fetch('/api/public/catalog')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const palette = d?.data?.palette;
        if (!alive || !Array.isArray(palette)) return;
        const map: Record<string, string> = {};
        palette.forEach((p: any) => { if (p?.id && p?.hex) map[String(p.id)] = String(p.hex); });
        setShopHex(map);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  return (
    <section aria-labelledby="yarn-colours-heading" data-testid="yarn-colours-card" className="bg-white rounded-2xl border border-stone-200/70 overflow-hidden">
      <div className="px-5 sm:px-6 py-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="yarn-colours-heading" className="font-serif text-base text-[#1C1917] flex items-center gap-2">
            <Palette size={18} className="text-[#7A5D33]" />
            Yarn colours <span className="font-sans text-sm text-stone-500">({yarns.length})</span>
          </h2>
          <p className="text-xs text-stone-500 mt-1">These are the colours on your custom order page. Amounts aren’t counted, so every colour can always be ordered.</p>
          {hasDuplicateNames && (
            <p data-testid="yarn-duplicate-warning" className="text-xs text-amber-800 mt-1.5">
              Some colours share a name, and customers see both. Tap one to rename it or remove it.
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="min-h-[44px] px-4 rounded-xl bg-[#1C1814] hover:bg-[#7A5D33] text-[#F5F0E8] text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus size={15} /> Add a colour
        </button>
      </div>
      {yarns.length === 0 ? (
        <p className="px-6 py-8 text-sm text-stone-500">No yarn colours yet. The custom order page shows the studio’s standard colours until you add your own.</p>
      ) : (
        <ul className="p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {yarns.map((m) => {
            const hex = (m.hex && m.hex !== '#008080' ? m.hex : shopHex[String(m.id)]) || '#D8C7B5';
            const extra = yarnSurchargeFor(m);
            const isDuplicate = (nameCounts[String(m.name || '').trim().toLowerCase()] || 0) > 1;
            return (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => onEdit(m)}
                  className="w-full min-h-[56px] flex items-center gap-3 px-3 py-2 rounded-xl border border-stone-200 bg-[#FCFAF6] hover:border-[#7A5D33]/60 text-left cursor-pointer"
                  aria-label={`Edit ${m.name}`}
                >
                  <span className="w-8 h-8 rounded-full border border-black/10 shrink-0" style={{ backgroundColor: hex }} aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-[13px] text-[#1C1814] truncate">{m.name}</span>
                    <span className="block text-[11px] text-stone-500">{extra > 0 ? `+$${extra} extra` : 'Included'}</span>
                    {isDuplicate && <span className="block text-[11px] text-amber-800">Same name as another colour</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
