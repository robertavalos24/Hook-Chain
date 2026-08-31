import React, { useState } from 'react';
import { Layers, ZoomIn, Eye, ArrowRight, CheckCircle2 } from 'lucide-react';

interface BagPatternDiagramProps {
  diagramType: 'chelsea-oval-tote' | 'sam-clutch-envelope' | 'custom';
  patternName: string;
}

export function BagPatternDiagram({ diagramType, patternName }: BagPatternDiagramProps) {
  const [activeTab, setActiveTab] = useState<'blueprint' | 'stitch' | 'dimensions'>('blueprint');

  if (diagramType === 'chelsea-oval-tote') {
    return (
      <div className="bg-stone-900 text-stone-100 rounded-2xl p-4 sm:p-6 border border-stone-800 shadow-lg overflow-hidden">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                Visual Pattern Diagram
              </span>
              <span className="text-xs font-mono text-stone-400">Scale: 1:1 Vector Blueprint</span>
            </div>
            <h4 className="text-base sm:text-lg font-serif font-bold text-white mt-1">
              Chelsea Base Construction &amp; Oval Expansion Geometry
            </h4>
          </div>

          <div className="flex items-center gap-1 bg-stone-800/80 p-1 rounded-xl border border-stone-700 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('blueprint')}
              className={`px-3 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                activeTab === 'blueprint' ? 'bg-amber-500 text-stone-950 font-bold shadow-xs' : 'text-stone-300 hover:text-white'
              }`}
            >
              📐 3D Anatomy
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('dimensions')}
              className={`px-3 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                activeTab === 'dimensions' ? 'bg-amber-500 text-stone-950 font-bold shadow-xs' : 'text-stone-300 hover:text-white'
              }`}
            >
              ⭕ Oval Base (Rnds 1-4)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('stitch')}
              className={`px-3 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                activeTab === 'stitch' ? 'bg-amber-500 text-stone-950 font-bold shadow-xs' : 'text-stone-300 hover:text-white'
              }`}
            >
              🧶 Waistcoat Stitch
            </button>
          </div>
        </div>

        {/* View 1: 3D Bag Anatomy & Assembly Map */}
        {activeTab === 'blueprint' && (
          <div className="py-4">
            <div className="relative w-full max-w-2xl mx-auto aspect-[16/10] bg-stone-950/60 rounded-xl border border-stone-800 p-2 sm:p-4 flex items-center justify-center">
              <svg viewBox="0 0 600 380" className="w-full h-full select-none" fill="none" xmlns="http://www.w3.org/2000/svg">
                {/* Background Grid */}
                <defs>
                  <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#292524" strokeWidth="0.5" />
                  </pattern>
                  <linearGradient id="bagWallGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#44403c" />
                    <stop offset="50%" stopColor="#57534e" />
                    <stop offset="100%" stopColor="#44403c" />
                  </linearGradient>
                  <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fbbf24" />
                    <stop offset="100%" stopColor="#d97706" />
                  </linearGradient>
                </defs>
                <rect width="600" height="380" fill="url(#grid)" />

                {/* Bag Body Wall Container */}
                {/* Shoulder Handle Arch */}
                <path
                  d="M 200 160 C 200 30, 400 30, 400 160"
                  stroke="#d97706"
                  strokeWidth="12"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M 200 160 C 200 30, 400 30, 400 160"
                  stroke="#fde68a"
                  strokeWidth="4"
                  strokeLinecap="round"
                  fill="none"
                />
                <text x="300" y="38" fill="#fde68a" fontSize="11" fontWeight="bold" textAnchor="middle">
                  Double-Strand Shoulder Loop (Drop: 9.0" / 55 Chains)
                </text>

                {/* Bag Main Body Isometric Silhouette */}
                <rect x="180" y="160" width="240" height="150" rx="8" fill="url(#bagWallGrad)" stroke="#a8a29e" strokeWidth="2" />
                
                {/* Dense CSC Texture Lines */}
                {[175, 190, 205, 220, 235, 250, 265, 280, 295].map((y, i) => (
                  <line key={i} x1="180" y1={y} x2="420" y2={y} stroke="#78716c" strokeWidth="1" strokeDasharray="3,3" />
                ))}

                {/* Top Rim Reinforcement Lip */}
                <rect x="176" y="155" width="248" height="14" rx="4" fill="#292524" stroke="#f59e0b" strokeWidth="1.5" />
                <text x="300" y="166" fill="#fef3c7" fontSize="10" fontWeight="bold" textAnchor="middle">
                  Rnds 23-25: Sl St Rim &amp; Top Reinforcement Lip
                </text>

                {/* Base Oval 3D Perspective Footprint */}
                <ellipse cx="300" cy="315" rx="120" ry="24" fill="#292524" stroke="#f59e0b" strokeWidth="2.5" />
                <ellipse cx="300" cy="315" rx="100" ry="16" fill="#1c1917" stroke="#78716c" strokeWidth="1" strokeDasharray="4,4" />
                <text x="300" y="320" fill="#fde68a" fontSize="11" fontWeight="bold" textAnchor="middle">
                  Rnds 1-4: Solid Oval Base (10.0" x 3.5" | 56 sts)
                </text>

                {/* Left Hardware D-Ring */}
                <circle cx="190" cy="165" r="9" stroke="url(#goldGrad)" strokeWidth="3" fill="#1c1917" />
                {/* Right Hardware D-Ring */}
                <circle cx="410" cy="165" r="9" stroke="url(#goldGrad)" strokeWidth="3" fill="#1c1917" />

                {/* Signature Corner Tassel */}
                <g transform="translate(170, 175)">
                  {/* Tassel Cap & Wire Ring */}
                  <rect x="0" y="0" width="16" height="12" rx="3" fill="#b45309" stroke="#fef08a" strokeWidth="1.5" />
                  <ellipse cx="8" cy="2" rx="6" ry="2" fill="#fde68a" />
                  {/* Tassel Fringe Skirt */}
                  <path d="M 0 12 L -6 65 L 22 65 L 16 12 Z" fill="#d97706" opacity="0.9" />
                  <path d="M 3 12 L 0 65 L 16 65 L 13 12 Z" fill="#fde68a" opacity="0.8" />
                  <text x="-12" y="45" fill="#fde68a" fontSize="10" fontWeight="bold" textAnchor="end">
                    6.0" Tassel
                  </text>
                </g>

                {/* Hook & Chain Brass Logo Badge */}
                <rect x="260" y="210" width="80" height="24" rx="4" fill="url(#goldGrad)" stroke="#fef08a" strokeWidth="1" />
                <text x="300" y="226" fill="#78350f" fontSize="9" fontWeight="900" textAnchor="middle" letterSpacing="1">
                  HOOK &amp; CHAIN
                </text>

                {/* Dimension Arrows */}
                {/* Width Arrow */}
                <line x1="180" y1="355" x2="420" y2="355" stroke="#38bdf8" strokeWidth="1.5" markerEnd="url(#arrow)" />
                <text x="300" y="370" fill="#38bdf8" fontSize="11" fontWeight="bold" textAnchor="middle">
                  ↔ Finished Width: 10.5 Inches
                </text>

                {/* Height Arrow */}
                <line x1="445" y1="160" x2="445" y2="310" stroke="#38bdf8" strokeWidth="1.5" />
                <text x="455" y="240" fill="#38bdf8" fontSize="11" fontWeight="bold" textAnchor="start">
                  ↕ Wall Height: 8.5"
                </text>
              </svg>
            </div>
            
            {/* Legend & Key Specs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-xs">
              <div className="bg-stone-800/60 p-2.5 rounded-xl border border-stone-700/50">
                <span className="text-stone-400 block text-[10px] uppercase font-bold">Foundation</span>
                <span className="text-white font-semibold">Ch 19 (7.5 inches)</span>
              </div>
              <div className="bg-stone-800/60 p-2.5 rounded-xl border border-stone-700/50">
                <span className="text-stone-400 block text-[10px] uppercase font-bold">Total Body Rnds</span>
                <span className="text-amber-400 font-semibold">25 Rounds Total</span>
              </div>
              <div className="bg-stone-800/60 p-2.5 rounded-xl border border-stone-700/50">
                <span className="text-stone-400 block text-[10px] uppercase font-bold">Perimeter Count</span>
                <span className="text-white font-semibold">56 Sts Consistent</span>
              </div>
              <div className="bg-stone-800/60 p-2.5 rounded-xl border border-stone-700/50">
                <span className="text-stone-400 block text-[10px] uppercase font-bold">Required Skeins</span>
                <span className="text-emerald-400 font-semibold">3.0 - 4.0 Skeins (~280 yds)</span>
              </div>
            </div>
          </div>
        )}

        {/* View 2: Oval Base Expansion Chart */}
        {activeTab === 'dimensions' && (
          <div className="py-4">
            <div className="bg-stone-950/60 rounded-xl border border-stone-800 p-4">
              <h5 className="text-sm font-bold text-amber-400 mb-2 flex items-center gap-2">
                <Layers size={15} /> 4-Round Solid Oval Expansion Formula
              </h5>
              <p className="text-xs text-stone-300 mb-4">
                Follow this exact corner expansion formula to create a completely flat, non-wavy oval base that gives the Chelsea its sturdy standing posture.
              </p>

              <div className="space-y-3">
                <div className="p-3 rounded-lg bg-stone-900 border border-stone-800 flex items-start gap-3 text-xs">
                  <span className="w-6 h-6 rounded-full bg-amber-500 text-stone-950 font-bold flex items-center justify-center shrink-0 text-[11px]">
                    0
                  </span>
                  <div className="flex-1">
                    <span className="font-bold text-white">Foundation Chain: </span>
                    <span className="text-stone-300">Ch 19 with 6.0mm hook (~7.5" long). Work into back bumps.</span>
                  </div>
                  <span className="text-stone-400 font-mono text-[11px]">19 chains</span>
                </div>

                <div className="p-3 rounded-lg bg-stone-900 border border-stone-800 flex items-start gap-3 text-xs">
                  <span className="w-6 h-6 rounded-full bg-amber-500 text-stone-950 font-bold flex items-center justify-center shrink-0 text-[11px]">
                    1
                  </span>
                  <div className="flex-1">
                    <span className="font-bold text-white">Round 1 (3-Sc Turn): </span>
                    <span className="text-stone-300">Sc in 2nd ch and next 16 ch (17 sc). Work 3 Sc in end chain to pivot. Work 16 sc down opposite side. Work 2 Sc in starting space.</span>
                  </div>
                  <span className="text-amber-400 font-mono font-bold text-[11px]">38 sts</span>
                </div>

                <div className="p-3 rounded-lg bg-stone-900 border border-stone-800 flex items-start gap-3 text-xs">
                  <span className="w-6 h-6 rounded-full bg-amber-500 text-stone-950 font-bold flex items-center justify-center shrink-0 text-[11px]">
                    2
                  </span>
                  <div className="flex-1">
                    <span className="font-bold text-white">Round 2 (Curve Increases): </span>
                    <span className="text-stone-300">Inc in first st, Sc 16, Inc in next 3 curve sts, Sc 16, Inc in last 2 sts.</span>
                  </div>
                  <span className="text-amber-400 font-mono font-bold text-[11px]">44 sts (+6)</span>
                </div>

                <div className="p-3 rounded-lg bg-stone-900 border border-stone-800 flex items-start gap-3 text-xs">
                  <span className="w-6 h-6 rounded-full bg-amber-500 text-stone-950 font-bold flex items-center justify-center shrink-0 text-[11px]">
                    3
                  </span>
                  <div className="flex-1">
                    <span className="font-bold text-white">Round 3 (Sc 1, Inc 1 Interval): </span>
                    <span className="text-stone-300">(Sc 1, Inc 1), Sc 16, (Sc 1, Inc 1) 3 times on curve, Sc 16, (Sc 1, Inc 1) 2 times.</span>
                  </div>
                  <span className="text-amber-400 font-mono font-bold text-[11px]">50 sts (+6)</span>
                </div>

                <div className="p-3 rounded-lg bg-stone-900 border border-stone-800 flex items-start gap-3 text-xs">
                  <span className="w-6 h-6 rounded-full bg-amber-500 text-stone-950 font-bold flex items-center justify-center shrink-0 text-[11px]">
                    4
                  </span>
                  <div className="flex-1">
                    <span className="font-bold text-white">Round 4 (Sc 2, Inc 1 Interval): </span>
                    <span className="text-stone-300">(Sc 2, Inc 1), Sc 16, (Sc 2, Inc 1) 3 times on curve, Sc 16, (Sc 2, Inc 1) 2 times.</span>
                  </div>
                  <span className="text-emerald-400 font-mono font-bold text-[11px]">56 sts (+6)</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* View 3: Waistcoat / Center Single Crochet Stitch Path */}
        {activeTab === 'stitch' && (
          <div className="py-4">
            <div className="bg-stone-950/60 rounded-xl border border-stone-800 p-4 text-xs space-y-4">
              <h5 className="text-sm font-bold text-amber-400 flex items-center gap-2">
                🧶 Center Single Crochet (CSC) / Waistcoat Stitch Execution
              </h5>
              <p className="text-stone-300 leading-relaxed">
                The Chelsea Tote uses Center Single Crochet (Waistcoat stitch) instead of standard single crochet. This creates an interlocking columnar fabric that mimics knitted stockinette stitch, providing massive structural support so the bag never collapses under its own weight.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="p-3 rounded-xl bg-stone-900/90 border border-stone-800">
                  <h6 className="font-bold text-white mb-1.5 flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-emerald-400" /> How to insert the hook
                  </h6>
                  <p className="text-stone-400 leading-relaxed text-[11px]">
                    Instead of inserting hook under the top 2 loops (horizontal V), insert hook <strong>directly between the two vertical legs of the "V"</strong> on the front post of the stitch from the previous round. Push hook out directly through the back post center.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-stone-900/90 border border-stone-800">
                  <h6 className="font-bold text-white mb-1.5 flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-amber-400" /> Golden Rule for Tension
                  </h6>
                  <p className="text-stone-400 leading-relaxed text-[11px]">
                    CSC tends to pull tight. Always pull your working yarn loop up to the <strong>full height of the current round</strong> before completing the yarn over and pull through. Use a 6.0mm or 7.0mm hook for smooth gliding.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // SAM CLUTCH DIAGRAM
  return (
    <div className="bg-stone-900 text-stone-100 rounded-2xl p-4 sm:p-6 border border-stone-800 shadow-lg overflow-hidden">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-purple-500/20 text-purple-400 border border-purple-500/30">
              Visual Pattern Diagram
            </span>
            <span className="text-xs font-mono text-stone-400">Scale: 1:1 Vector Blueprint</span>
          </div>
          <h4 className="text-base sm:text-lg font-serif font-bold text-white mt-1">
            Sam Clutch 1-Piece Envelope Blueprint &amp; Handle Cutout Geometry
          </h4>
        </div>

        <div className="flex items-center gap-1 bg-stone-800/80 p-1 rounded-xl border border-stone-700 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('blueprint')}
            className={`px-3 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
              activeTab === 'blueprint' ? 'bg-purple-500 text-white font-bold shadow-xs' : 'text-stone-300 hover:text-white'
            }`}
          >
            📐 Flat Blueprint
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('dimensions')}
            className={`px-3 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
              activeTab === 'dimensions' ? 'bg-purple-500 text-white font-bold shadow-xs' : 'text-stone-300 hover:text-white'
            }`}
          >
            👜 Folded 3D View
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('stitch')}
            className={`px-3 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
              activeTab === 'stitch' ? 'bg-purple-500 text-white font-bold shadow-xs' : 'text-stone-300 hover:text-white'
            }`}
          >
            ✂️ Handle Cutout
          </button>
        </div>
      </div>

      {/* View 1: Flat Envelope Blueprint */}
      {activeTab === 'blueprint' && (
        <div className="py-4">
          <div className="relative w-full max-w-2xl mx-auto aspect-[16/11] bg-stone-950/60 rounded-xl border border-stone-800 p-2 sm:p-4 flex items-center justify-center">
            <svg viewBox="0 0 600 420" className="w-full h-full select-none" fill="none" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id="gridClutch" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#292524" strokeWidth="0.5" />
                </pattern>
                <linearGradient id="clutchBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#3b0764" />
                  <stop offset="100%" stopColor="#1e1b4b" />
                </linearGradient>
                <linearGradient id="goldPlate" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fbbf24" />
                  <stop offset="100%" stopColor="#d97706" />
                </linearGradient>
              </defs>
              <rect width="600" height="420" fill="url(#gridClutch)" />

              {/* Main Flat Piece Container (11" Width x 18" Unfolded Length) */}
              {/* Outer Flat Rectangle */}
              <rect x="150" y="20" width="300" height="370" rx="10" fill="#2e1065" stroke="#a855f7" strokeWidth="2" />

              {/* Section 4: Top Flap & Handle Cutout (Rows 39 - 48) */}
              <rect x="150" y="20" width="300" height="90" rx="10" fill="#4c1d95" stroke="#c084fc" strokeWidth="1.5" />
              <text x="300" y="45" fill="#e9d5ff" fontSize="11" fontWeight="bold" textAnchor="middle">
                Top Envelope Flap (Rows 39 - 48)
              </text>

              {/* Integrated Top Handle Cutout Opening */}
              <rect x="230" y="55" width="140" height="32" rx="16" fill="#0f172a" stroke="#fbbf24" strokeWidth="2.5" />
              <text x="300" y="75" fill="#fde68a" fontSize="10" fontWeight="bold" textAnchor="middle">
                Row 43: Ch 14 Handle Grip (5.5" W)
              </text>

              {/* Logo Badge Marker */}
              <rect x="265" y="94" width="70" height="14" rx="3" fill="url(#goldPlate)" />
              <text x="300" y="104" fill="#78350f" fontSize="7" fontWeight="900" textAnchor="middle">
                HOOK &amp; CHAIN
              </text>

              {/* Flap Fold Line (Dashed) */}
              <line x1="150" y1="110" x2="450" y2="110" stroke="#f43f5e" strokeWidth="2" strokeDasharray="6,4" />
              <text x="460" y="114" fill="#f43f5e" fontSize="9" fontWeight="bold" textAnchor="start">
                Fold Line 1 (Flap Down)
              </text>

              {/* Section 3: Back Panel Wall (Rows 22 - 38) */}
              <rect x="150" y="110" width="300" height="120" fill="#3b0764" stroke="#a855f7" strokeWidth="1" />
              <text x="300" y="175" fill="#d8b4fe" fontSize="11" fontWeight="bold" textAnchor="middle">
                Back Panel Wall (Rows 22 - 38 | 5.5" Height)
              </text>

              {/* Section 2: Bottom Gusset Depth (Rows 19 - 21) */}
              <rect x="150" y="230" width="300" height="30" fill="#1e1b4b" stroke="#38bdf8" strokeWidth="1.5" />
              <text x="300" y="250" fill="#7dd3fc" fontSize="10" fontWeight="bold" textAnchor="middle">
                Bottom Gusset Fold Crease (Rows 19 - 21 | 1.5" Depth)
              </text>
              <line x1="150" y1="230" x2="450" y2="230" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="4,3" />
              <line x1="150" y1="260" x2="450" y2="260" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="4,3" />

              {/* Section 1: Front Panel Wall (Rows 1 - 18) */}
              <rect x="150" y="260" width="300" height="130" rx="8" fill="#3b0764" stroke="#a855f7" strokeWidth="1" />
              <text x="300" y="330" fill="#d8b4fe" fontSize="11" fontWeight="bold" textAnchor="middle">
                Front Panel Wall (Rows 1 - 18 | 5.5" Height)
              </text>
              <text x="300" y="375" fill="#a855f7" fontSize="10" fontStyle="italic" textAnchor="middle">
                Foundation: Ch 29 with 5.5mm hook (28 sts across)
              </text>

              {/* Side Seams Arrow Indicators */}
              <path d="M 140 370 L 140 280 Q 140 260 140 230 L 140 130" stroke="#34d399" strokeWidth="2" strokeDasharray="4,3" markerEnd="url(#arrow)" />
              <text x="130" y="250" fill="#34d399" fontSize="9" fontWeight="bold" textAnchor="end">
                Side Seam Join
              </text>
            </svg>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-xs">
            <div className="bg-stone-800/60 p-2.5 rounded-xl border border-stone-700/50">
              <span className="text-stone-400 block text-[10px] uppercase font-bold">Unfolded Length</span>
              <span className="text-white font-semibold">18.0 Inches Total</span>
            </div>
            <div className="bg-stone-800/60 p-2.5 rounded-xl border border-stone-700/50">
              <span className="text-stone-400 block text-[10px] uppercase font-bold">Folded Dimensions</span>
              <span className="text-purple-400 font-semibold">11.0" W x 6.5" H x 2.0" D</span>
            </div>
            <div className="bg-stone-800/60 p-2.5 rounded-xl border border-stone-700/50">
              <span className="text-stone-400 block text-[10px] uppercase font-bold">Row Width</span>
              <span className="text-white font-semibold">28 Sts Constant</span>
            </div>
            <div className="bg-stone-800/60 p-2.5 rounded-xl border border-stone-700/50">
              <span className="text-stone-400 block text-[10px] uppercase font-bold">Yardage Check</span>
              <span className="text-emerald-400 font-semibold">130 - 150 yds (min 125 yds)</span>
            </div>
          </div>
        </div>
      )}

      {/* View 2: Folded 3D Structure */}
      {activeTab === 'dimensions' && (
        <div className="py-4">
          <div className="bg-stone-950/60 rounded-xl border border-stone-800 p-4 text-xs space-y-4">
            <h5 className="text-sm font-bold text-purple-400 flex items-center gap-2">
              👜 Folded Envelope Assembly &amp; Side Seams
            </h5>
            <p className="text-stone-300">
              Once you reach Row 48 and block the flat piece to 11" x 18", follow these three folding steps:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="p-3 bg-stone-900 border border-stone-800 rounded-xl">
                <span className="inline-block px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-bold text-[10px] mb-1.5">
                  STEP 1: Bottom Gusset
                </span>
                <h6 className="font-bold text-white text-xs mb-1">Fold along Row 19 &amp; 21</h6>
                <p className="text-stone-400 text-[11px] leading-relaxed">
                  Fold the front panel up against the back panel. The 3 gusset rows automatically square off into a flat 1.5" floor.
                </p>
              </div>

              <div className="p-3 bg-stone-900 border border-stone-800 rounded-xl">
                <span className="inline-block px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-bold text-[10px] mb-1.5">
                  STEP 2: Side Seams
                </span>
                <h6 className="font-bold text-white text-xs mb-1">Slip Stitch Exterior Edge</h6>
                <p className="text-stone-400 text-[11px] leading-relaxed">
                  Join yarn at bottom corner and work 18 slip stitches through both layers up each side edge. Fasten off inside.
                </p>
              </div>

              <div className="p-3 bg-stone-900 border border-stone-800 rounded-xl">
                <span className="inline-block px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-bold text-[10px] mb-1.5">
                  STEP 3: Fold Flap
                </span>
                <h6 className="font-bold text-white text-xs mb-1">Engage Magnetic Clasp</h6>
                <p className="text-stone-400 text-[11px] leading-relaxed">
                  Fold top flap downward over the front wall. The oval handle aligns with comfortable hand grip height.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View 3: Handle Cutout Detail */}
      {activeTab === 'stitch' && (
        <div className="py-4">
          <div className="bg-stone-950/60 rounded-xl border border-stone-800 p-4 text-xs space-y-4">
            <h5 className="text-sm font-bold text-purple-400 flex items-center gap-2">
              ✂️ Row 43 - 44 Ergonomic Handle Cutout Formula
            </h5>
            <p className="text-stone-300">
              The Sam Clutch top handle is created seamlessly without cutting the yarn:
            </p>

            <div className="space-y-2.5">
              <div className="p-3 bg-stone-900 border border-stone-800 rounded-xl flex items-start gap-3">
                <span className="font-mono font-bold text-purple-400 text-xs shrink-0">Row 43:</span>
                <div className="text-stone-300 text-[11px]">
                  Work <strong>7 HBSC</strong>, <strong>Ch 14 loosely</strong> (skip 14 center stitches), work <strong>7 HBSC</strong> in remaining 7 sts. Ch 1, turn.
                </div>
              </div>

              <div className="p-3 bg-stone-900 border border-stone-800 rounded-xl flex items-start gap-3">
                <span className="font-mono font-bold text-purple-400 text-xs shrink-0">Row 44:</span>
                <div className="text-stone-300 text-[11px]">
                  Work <strong>7 HBSC</strong>, work <strong>16 Sc tightly around the chain space</strong> (completely encasing the 14-chain loop for a rounded, soft handle grip), work <strong>7 HBSC</strong> to end. Ch 1, turn.
                </div>
              </div>

              <div className="p-3 bg-stone-900 border border-stone-800 rounded-xl flex items-start gap-3">
                <span className="font-mono font-bold text-amber-400 text-xs shrink-0">No-Handle:</span>
                <div className="text-stone-300 text-[11px]">
                  If crafting the <strong>No Handle Metal Clasp Pouch</strong>, skip the chain opening in Row 43 and work standard single crochet for 6 rows straight before mounting the gold kiss-lock frame.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
