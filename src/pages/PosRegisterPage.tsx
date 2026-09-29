import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Store, ShieldCheck } from 'lucide-react';
import { MarketsRegisterManager } from '../MarketsRegisterManager';

export default function PosRegisterPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] font-sans flex flex-col">
      {/* Top Banner Navigation Bar for Fast Studio Access */}
      <header className="bg-white border-b border-stone-200 px-4 py-3 sm:px-6 flex items-center justify-between sticky top-0 z-50 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/admin')}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-mono font-medium text-stone-600 bg-stone-100 hover:bg-stone-200 hover:text-stone-900 transition-colors cursor-pointer"
            title="Return to Studio Workspace"
          >
            <ArrowLeft size={14} />
            <span className="hidden sm:inline">Atelier Workspace</span>
          </button>

          <div className="h-4 w-px bg-stone-200" />

          <div className="flex items-center gap-2">
            <span className="font-serif font-bold text-base sm:text-lg text-[#1C1917] tracking-tight">
              Hook &amp; Chain
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold border border-emerald-200 uppercase tracking-widest flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live POS Register
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate('/boutique')}
            className="px-3 py-1.5 rounded-xl text-xs font-mono text-stone-600 hover:text-stone-900 hover:bg-stone-100 transition-colors cursor-pointer hidden md:flex items-center gap-1.5 border border-stone-200"
          >
            <Store size={13} />
            <span>Storefront Boutique</span>
          </button>
          <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-mono bg-stone-50 border border-stone-200 text-stone-500">
            <ShieldCheck size={13} className="text-[#008080]" />
            <span className="hidden sm:inline">Dallas Atelier 75219</span>
          </div>
        </div>
      </header>

      {/* Main Full-Screen Standalone Register Component */}
      <main className="flex-1 flex flex-col">
        <MarketsRegisterManager onExit={() => navigate('/admin')} />
      </main>
    </div>
  );
}
