import React, { useState } from 'react';
import { Material } from '../../types';
import { Printer, X, Tag, Package, Check, Sparkles } from 'lucide-react';
import { getMaterialColorSwatch } from '../../utils/colorSwatchHelper';

interface PrintableBinLabelsModalProps {
  materials: Material[];
  selectedIds?: Set<string>;
  isOpen: boolean;
  onClose: () => void;
}

export function PrintableBinLabelsModal({
  materials,
  selectedIds,
  isOpen,
  onClose,
}: PrintableBinLabelsModalProps) {
  const [labelSize, setLabelSize] = useState<'standard' | 'compact'>('standard');
  const [includeBarcode, setIncludeBarcode] = useState(true);
  const [includeColorDot, setIncludeColorDot] = useState(true);

  if (!isOpen) return null;

  const targetMaterials = selectedIds && selectedIds.size > 0
    ? materials.filter(m => selectedIds.has(m.id))
    : materials;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-900/70 backdrop-blur-xs animate-fadeIn">
      <div 
        className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-stone-200 overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header - Screen Only */}
        <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50/90 print:hidden">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-stone-900 text-white flex items-center justify-center shadow-2xs">
              <Tag size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-serif font-bold text-stone-900">
                  Workshop Storage Bin &amp; Shelf Labels
                </h2>
                <span className="bg-stone-100 text-stone-800 text-[11px] font-bold px-2 py-0.5 rounded-full border border-stone-200">
                  {targetMaterials.length} Labels Ready
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Clean, adhesive-ready labels with SKUs, colorways, specs, and shelf barcodes.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl font-semibold text-xs shadow-sm transition-colors cursor-pointer"
            >
              <Printer size={15} />
              <span>Print {targetMaterials.length} Labels</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-full transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Options Toolbar - Screen Only */}
        <div className="px-6 py-2.5 bg-stone-100/70 border-b border-stone-200 flex flex-wrap items-center justify-between gap-3 text-xs print:hidden">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <span className="text-stone-500 font-medium">Label Layout:</span>
              <button
                type="button"
                onClick={() => setLabelSize('standard')}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer border ${
                  labelSize === 'standard'
                    ? 'bg-white text-stone-900 shadow-2xs border-stone-300'
                    : 'bg-transparent text-stone-600 border-transparent hover:bg-stone-200/60'
                }`}
              >
                Standard (2&times;3")
              </button>
              <button
                type="button"
                onClick={() => setLabelSize('compact')}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer border ${
                  labelSize === 'compact'
                    ? 'bg-white text-stone-900 shadow-2xs border-stone-300'
                    : 'bg-transparent text-stone-600 border-transparent hover:bg-stone-200/60'
                }`}
              >
                Compact (1.5&times;2.5")
              </button>
            </div>

            <label className="inline-flex items-center gap-1.5 cursor-pointer text-stone-700 select-none">
              <input
                type="checkbox"
                checked={includeBarcode}
                onChange={e => setIncludeBarcode(e.target.checked)}
                className="rounded text-stone-900 focus:ring-stone-400"
              />
              <span>Mock Barcode</span>
            </label>

            <label className="inline-flex items-center gap-1.5 cursor-pointer text-stone-700 select-none">
              <input
                type="checkbox"
                checked={includeColorDot}
                onChange={e => setIncludeColorDot(e.target.checked)}
                className="rounded text-stone-900 focus:ring-stone-400"
              />
              <span>Color Swatch</span>
            </label>
          </div>

          <span className="text-[11px] text-stone-400">
            Tip: Use "Save as PDF" or print directly on sticker sheets.
          </span>
        </div>

        {/* Printable Label Sheet Container */}
        <div className="flex-1 overflow-y-auto p-6 bg-stone-100/50 print:bg-white print:p-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 print:grid-cols-3 print:gap-2 print:p-2">
            {targetMaterials.map(m => {
              const swatch = getMaterialColorSwatch(m);
              const sku = `HKC-${m.id.substring(m.id.length - 6).toUpperCase()}`;

              return (
                <div
                  key={m.id}
                  className={`bg-white rounded-xl border border-stone-300 shadow-2xs flex flex-col justify-between overflow-hidden print:border-black print:shadow-none ${
                    labelSize === 'standard' ? 'p-4 min-h-[140px]' : 'p-3 min-h-[110px]'
                  }`}
                >
                  {/* Top: Brand / Category */}
                  <div>
                    <div className="flex items-center justify-between gap-1.5 text-[10px] uppercase font-bold text-stone-400 pb-1 border-b border-stone-100 print:text-black">
                      <span className="truncate">{m.brand || 'HOOK & CHAIN'}</span>
                      <span className="text-stone-500 font-mono print:text-black">{m.category || 'SUPPLY'}</span>
                    </div>

                    {/* Material Title */}
                    <div className="mt-1.5 flex items-start gap-2">
                      {includeColorDot && swatch && (
                        <div
                          className="w-4 h-4 rounded-full shrink-0 mt-0.5 border shadow-2xs print:border-black"
                          style={{ backgroundColor: swatch.hex }}
                        />
                      )}
                      <div className="min-w-0">
                        <h4 className="font-bold text-stone-900 text-xs sm:text-sm leading-tight truncate">
                          {m.name}
                        </h4>
                        {m.yarnType && (
                          <p className="text-[10px] text-stone-500 truncate mt-0.5">
                            {m.yarnType}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Specs string */}
                    {(m.gramsPerUnit || m.lengthMeters) && (
                      <div className="mt-1 flex items-center gap-2 text-[10px] text-stone-600 font-medium">
                        {m.gramsPerUnit && <span>⚖️ {m.gramsPerUnit}g</span>}
                        {m.lengthMeters && <span>📏 {m.lengthMeters}m</span>}
                      </div>
                    )}
                  </div>

                  {/* Bottom: SKU & Mock Barcode */}
                  <div className="mt-3 pt-1.5 border-t border-stone-100 flex items-end justify-between gap-2">
                    <div>
                      <span className="text-[9px] font-mono text-stone-400 block uppercase print:text-black">SKU / BIN</span>
                      <span className="text-[11px] font-mono font-bold text-stone-900 print:text-black">{sku}</span>
                    </div>

                    {includeBarcode && (
                      <div className="flex flex-col items-end">
                        {/* CSS Mock Barcode */}
                        <div className="flex items-end gap-[1.5px] h-5 opacity-80">
                          <div className="w-[1.5px] h-full bg-black" />
                          <div className="w-[1px] h-full bg-black" />
                          <div className="w-[2.5px] h-full bg-black" />
                          <div className="w-[1px] h-full bg-black" />
                          <div className="w-[3px] h-full bg-black" />
                          <div className="w-[1px] h-full bg-black" />
                          <div className="w-[2px] h-full bg-black" />
                          <div className="w-[1.5px] h-full bg-black" />
                          <div className="w-[3px] h-full bg-black" />
                          <div className="w-[1px] h-full bg-black" />
                          <div className="w-[2px] h-full bg-black" />
                        </div>
                        <span className="text-[8px] font-mono text-stone-400 mt-0.5">{sku}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-stone-50 border-t border-stone-200 flex items-center justify-between text-xs print:hidden">
          <span className="text-stone-500">
            Formatted for standard Avery 2x3" multi-sheet label paper or thermal label makers.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
