import React, { useState, useMemo, useRef } from 'react';
import { 
  BookOpen, 
  Layers, 
  Pencil, 
  Trash2, 
  Plus, 
  X, 
  Check, 
  Printer, 
  Copy, 
  Upload, 
  Image as ImageIcon, 
  Search, 
  RotateCcw, 
  CheckCircle2, 
  Clock, 
  Sparkles, 
  ArrowRight,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  ExternalLink
} from 'lucide-react';
import { BagPattern, PatternStep, PatternVariation, PatternPhoto } from '../types';
import { BagPatternDiagram } from './BagPatternDiagram';
import { compressAndReadImage } from '../utils/imageUtils';
import { cleanImageUrl, handleImageErrorFallback } from '../utils/bagPhotoRegistry';

interface BagPatternManagerProps {
  patterns: BagPattern[];
  onAddPattern: (pattern: Omit<BagPattern, 'id'>) => void;
  onUpdatePattern: (id: string, updates: Partial<BagPattern>) => void;
  onDeletePattern: (id: string) => void;
  onResetDefaults: () => void;
  selectedBaseModel?: 'Chelsea' | 'Sam Clutch' | null;
  initialSelectedBase?: 'Chelsea' | 'Sam Clutch' | null;
}

export function BagPatternManager({
  patterns,
  onAddPattern,
  onUpdatePattern,
  onDeletePattern,
  onResetDefaults,
  selectedBaseModel,
  initialSelectedBase
}: BagPatternManagerProps) {
  const effectiveBase = selectedBaseModel || initialSelectedBase;

  // Model filter: 'all' | 'Chelsea' | 'Sam Clutch'
  const [modelFilter, setModelFilter] = useState<'all' | 'Chelsea' | 'Sam Clutch'>(
    effectiveBase || 'all'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [activePatternId, setActivePatternId] = useState<string>(() => {
    if (effectiveBase === 'Chelsea') return 'pattern-chelsea-base';
    if (effectiveBase === 'Sam Clutch') return 'pattern-sam-clutch-base';
    return patterns[0]?.id || 'pattern-chelsea-base';
  });

  // Sync if effectiveBase prop changes
  React.useEffect(() => {
    if (effectiveBase) {
      setModelFilter(effectiveBase);
      const match = patterns.find(p => p.baseModel === effectiveBase);
      if (match) {
        setActivePatternId(match.id);
      }
    }
  }, [effectiveBase, patterns]);

  // Active view tab inside the active pattern: 'written' | 'diagram' | 'interactive' | 'variations' | 'specs'
  const [viewTab, setViewTab] = useState<'written' | 'diagram' | 'interactive' | 'variations' | 'specs'>('written');

  // Interactive Row / Round Tracker State
  const [activeRoundCount, setActiveRoundCount] = useState<Record<string, number>>({});
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});

  // Toast / Copy notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Edit / Add Modal State
  const [isEditingModalOpen, setIsEditingModalOpen] = useState(false);
  const [editingPatternId, setEditingPatternId] = useState<string | null>(null);

  // Form State for Pattern Editor
  const [formName, setFormName] = useState('');
  const [formBaseModel, setFormBaseModel] = useState<'Chelsea' | 'Sam Clutch' | 'Custom'>('Chelsea');
  const [formDifficulty, setFormDifficulty] = useState<'Beginner' | 'Advanced Beginner' | 'Intermediate' | 'Advanced'>('Advanced Beginner');
  const [formHookSize, setFormHookSize] = useState('');
  const [formYarnWeight, setFormYarnWeight] = useState('');
  const [formYardage, setFormYardage] = useState('');
  const [formSkeins, setFormSkeins] = useState('');
  const [formDimensions, setFormDimensions] = useState('');
  const [formGauge, setFormGauge] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCoverImage, setFormCoverImage] = useState('');
  const [formDiagramType, setFormDiagramType] = useState<'chelsea-oval-tote' | 'sam-clutch-envelope' | 'custom'>('chelsea-oval-tote');
  const [formMaterials, setFormMaterials] = useState<string[]>(['']);
  const [formTools, setFormTools] = useState<string[]>(['']);
  const [formSteps, setFormSteps] = useState<PatternStep[]>([]);
  const [formCustomNotes, setFormCustomNotes] = useState('');

  const coverFileRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Filtered patterns list
  const filteredPatterns = useMemo(() => {
    return patterns.filter(p => {
      if (modelFilter !== 'all' && p.baseModel !== modelFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const inName = p.name.toLowerCase().includes(q);
        const inDesc = p.description.toLowerCase().includes(q);
        const inSteps = p.steps.some(s => s.instruction.toLowerCase().includes(q) || s.sectionTitle.toLowerCase().includes(q));
        if (!inName && !inDesc && !inSteps) return false;
      }
      return true;
    });
  }, [patterns, modelFilter, searchQuery]);

  // Currently selected pattern object
  const activePattern = useMemo(() => {
    return patterns.find(p => p.id === activePatternId) || filteredPatterns[0] || patterns[0];
  }, [patterns, activePatternId, filteredPatterns]);

  // Handle opening edit modal
  const handleOpenEditModal = (p?: BagPattern) => {
    if (p) {
      setEditingPatternId(p.id);
      setFormName(p.name);
      setFormBaseModel(p.baseModel);
      setFormDifficulty(p.difficulty);
      setFormHookSize(p.hookSize);
      setFormYarnWeight(p.yarnWeight);
      setFormYardage(p.approxYardage);
      setFormSkeins(p.skeinsEstimate);
      setFormDimensions(p.finishedDimensions);
      setFormGauge(p.gauge);
      setFormDescription(p.description);
      setFormCoverImage(p.coverImage || '');
      setFormDiagramType(p.diagramType);
      setFormMaterials(p.materialsRequired?.length ? [...p.materialsRequired] : ['']);
      setFormTools(p.toolsRequired?.length ? [...p.toolsRequired] : ['']);
      setFormSteps(p.steps?.length ? JSON.parse(JSON.stringify(p.steps)) : []);
      setFormCustomNotes(p.customNotes || '');
    } else {
      setEditingPatternId(null);
      setFormName('New Custom Bag Pattern');
      setFormBaseModel('Chelsea');
      setFormDifficulty('Advanced Beginner');
      setFormHookSize('6.0mm (US J-10)');
      setFormYarnWeight('Chunky Cotton Tube Yarn');
      setFormYardage('250 - 300 yards');
      setFormSkeins('3 skeins (~200g each)');
      setFormDimensions('10.0" W x 8.0" H x 3.0" D');
      setFormGauge('10 sc x 9 rows = 4" x 4"');
      setFormDescription('Custom handcrafted crochet bag blueprint pattern.');
      setFormCoverImage('');
      setFormDiagramType('chelsea-oval-tote');
      setFormMaterials(['3 Skeins Cotton Tube Yarn', '2x Metal D-Rings', '1x Magnetic Clasp']);
      setFormTools(['6.0mm Crochet Hook', 'Tapestry Needle', 'Stitch Markers', 'Scissors']);
      setFormSteps([
        {
          id: `step_${Date.now()}_1`,
          sectionTitle: 'Section 1: Base Foundation',
          roundsOrRows: 'Rounds 1 - 4',
          instruction: 'Ch 19, Sc in 2nd ch from hook and work oval increases.',
          stitchCount: '56 sts'
        }
      ]);
      setFormCustomNotes('');
    }
    setIsEditingModalOpen(true);
  };

  const handleSavePatternForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;

    const patternData: Omit<BagPattern, 'id'> = {
      name: formName.trim(),
      baseModel: formBaseModel,
      difficulty: formDifficulty,
      hookSize: formHookSize.trim() || '6.0mm',
      yarnWeight: formYarnWeight.trim() || 'Chunky Tube Yarn',
      approxYardage: formYardage.trim() || '250 yards',
      skeinsEstimate: formSkeins.trim() || '3 skeins',
      finishedDimensions: formDimensions.trim() || '10" x 8"',
      gauge: formGauge.trim() || '10 sc x 9 rows = 4" x 4"',
      coverImage: cleanImageUrl(formCoverImage) || undefined,
      diagramType: formDiagramType,
      description: formDescription.trim(),
      materialsRequired: formMaterials.map(m => m.trim()).filter(Boolean),
      toolsRequired: formTools.map(t => t.trim()).filter(Boolean),
      abbreviations: activePattern?.abbreviations || [
        { term: 'Ch', definition: 'Chain' },
        { term: 'Sc', definition: 'Single Crochet' },
        { term: 'Sl St', definition: 'Slip Stitch' }
      ],
      steps: formSteps.length > 0 ? formSteps : [
        {
          id: `step_${Date.now()}`,
          sectionTitle: 'Section 1: Foundation',
          roundsOrRows: 'Rounds 1 - 4',
          instruction: 'Foundation stitches.',
          stitchCount: '56 sts'
        }
      ],
      variations: activePattern?.variations || [],
      customNotes: formCustomNotes.trim() || undefined,
      lastUpdated: new Date().toISOString()
    };

    if (editingPatternId) {
      onUpdatePattern(editingPatternId, patternData);
      showToast(`Updated pattern "${formName.trim()}"!`);
    } else {
      onAddPattern(patternData);
      showToast(`Created new pattern "${formName.trim()}"!`);
    }

    setIsEditingModalOpen(false);
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressAndReadImage(file);
      setFormCoverImage(compressed);
    } catch (err) {
      console.error('Error reading image:', err);
    }
  };

  // Copy full written pattern text to clipboard
  const handleCopyWrittenPattern = () => {
    if (!activePattern) return;
    const textLines: string[] = [
      `=========================================`,
      `${activePattern.name.toUpperCase()}`,
      `Hook & Chain Handcrafted Crochet Blueprint`,
      `=========================================`,
      ``,
      `Difficulty: ${activePattern.difficulty}`,
      `Base Bag Model: ${activePattern.baseModel}`,
      `Hook Size: ${activePattern.hookSize}`,
      `Yarn Weight: ${activePattern.yarnWeight}`,
      `Yardage / Skeins: ${activePattern.approxYardage} (${activePattern.skeinsEstimate})`,
      `Finished Dimensions: ${activePattern.finishedDimensions}`,
      `Gauge: ${activePattern.gauge}`,
      ``,
      `DESCRIPTION:`,
      `${activePattern.description}`,
      ``,
      `REQUIRED MATERIALS:`,
      ...activePattern.materialsRequired.map(m => `• ${m}`),
      ``,
      `TOOLS:`,
      ...activePattern.toolsRequired.map(t => `• ${t}`),
      ``,
      `ABBREVIATIONS:`,
      ...activePattern.abbreviations.map(a => `• ${a.term}: ${a.definition}`),
      ``,
      `=========================================`,
      `STEP-BY-STEP WRITTEN INSTRUCTIONS:`,
      `=========================================`,
      ``
    ];

    activePattern.steps.forEach((step, idx) => {
      textLines.push(`[${idx + 1}] ${step.sectionTitle.toUpperCase()} (${step.roundsOrRows || ''})`);
      if (step.stitchCount) textLines.push(`Stitch Count: ${step.stitchCount}`);
      textLines.push(step.instruction);
      if (step.tips) textLines.push(`Tip: ${step.tips}`);
      textLines.push(``);
    });

    if (activePattern.variations && activePattern.variations.length > 0) {
      textLines.push(`=========================================`);
      textLines.push(`SILHOUETTE VARIATIONS:`);
      textLines.push(`=========================================`);
      activePattern.variations.forEach(v => {
        textLines.push(`• ${v.title} (${v.badgeText || ''}):`);
        textLines.push(`  ${v.description}`);
        v.adjustments.forEach(adj => textLines.push(`  - ${adj}`));
        if (v.materialsAdjustment) textLines.push(`  - Materials: ${v.materialsAdjustment}`);
        textLines.push(``);
      });
    }

    navigator.clipboard.writeText(textLines.join('\n'));
    showToast('Copied full written pattern to clipboard!');
  };

  // Print pattern sheet
  const handlePrint = () => {
    window.print();
  };

  // Completed steps calculation for active crafting mode
  const totalSteps = activePattern?.steps?.length || 1;
  const currentCompletedCount = useMemo(() => {
    if (!activePattern) return 0;
    return activePattern.steps.filter(s => completedSteps[`${activePattern.id}_${s.id}`]).length;
  }, [activePattern, completedSteps]);
  const progressPercent = Math.round((currentCompletedCount / totalSteps) * 100);

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-stone-900 text-white px-4 py-2.5 rounded-xl shadow-xl border border-stone-700 flex items-center gap-2 text-xs font-semibold animate-fadeIn">
          <Check className="text-emerald-400" size={16} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Controls: Filter Pills & Pattern Selector */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Left: Base Model Filter Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold uppercase tracking-wider text-stone-400 mr-1 flex items-center gap-1">
            <Layers size={13} /> Base Bags:
          </span>
          <button
            type="button"
            onClick={() => setModelFilter('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              modelFilter === 'all'
                ? 'bg-stone-900 text-white shadow-xs'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            All Base Patterns ({patterns.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setModelFilter('Chelsea');
              const chelseaPattern = patterns.find(p => p.baseModel === 'Chelsea');
              if (chelseaPattern) setActivePatternId(chelseaPattern.id);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              modelFilter === 'Chelsea'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-200/60'
            }`}
          >
            👜 Chelsea Base Pattern
          </button>
          <button
            type="button"
            onClick={() => {
              setModelFilter('Sam Clutch');
              const clutchPattern = patterns.find(p => p.baseModel === 'Sam Clutch');
              if (clutchPattern) setActivePatternId(clutchPattern.id);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              modelFilter === 'Sam Clutch'
                ? 'bg-purple-700 text-white shadow-xs'
                : 'bg-purple-50 text-purple-900 hover:bg-purple-100 border border-purple-200/60'
            }`}
          >
            👛 Sam Clutch Base Pattern
          </button>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative min-w-[180px] flex-1 sm:flex-initial">
            <Search size={13} className="absolute left-3 top-2.5 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search stitches, steps..."
              className="w-full pl-8 pr-3 py-1.5 border border-stone-200 rounded-xl text-xs focus:ring-1 focus:ring-stone-500 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => handleOpenEditModal()}
            className="inline-flex items-center gap-1.5 bg-stone-900 text-white px-3.5 py-1.5 rounded-xl text-xs font-semibold hover:bg-stone-800 transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
          >
            <Plus size={14} /> New Pattern
          </button>

          <button
            type="button"
            onClick={onResetDefaults}
            className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
            title="Reset to official Hook & Chain default patterns"
          >
            <RotateCcw size={15} />
          </button>
        </div>
      </div>

      {/* Pattern Cards Quick Switcher Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filteredPatterns.map(p => {
          const isActive = p.id === activePattern?.id;
          const isChelsea = p.baseModel === 'Chelsea';
          const isClutch = p.baseModel === 'Sam Clutch';

          return (
            <div
              key={p.id}
              onClick={() => setActivePatternId(p.id)}
              className={`p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer flex items-start gap-3.5 ${
                isActive
                  ? isChelsea
                    ? 'bg-amber-50/70 border-amber-400 ring-2 ring-amber-400/40 shadow-xs'
                    : isClutch
                    ? 'bg-purple-50/70 border-purple-400 ring-2 ring-purple-400/40 shadow-xs'
                    : 'bg-stone-100 border-stone-400 ring-2 ring-stone-400/40 shadow-xs'
                  : 'bg-white border-stone-200 hover:border-stone-300 hover:bg-stone-50/50'
              }`}
            >
              {/* Pattern Cover / Icon */}
              <div className="w-14 h-14 rounded-xl overflow-hidden bg-stone-100 border border-stone-200 shrink-0 flex items-center justify-center relative">
                {cleanImageUrl(p.coverImage) ? (
                  <img
                    src={cleanImageUrl(p.coverImage) || undefined}
                    alt={p.name}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={handleImageErrorFallback}
                  />
                ) : (
                  <span className="text-2xl">{isChelsea ? '👜' : isClutch ? '👛' : '🧶'}</span>
                )}
                {isActive && (
                  <div className="absolute top-1 right-1 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-1">
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                    isChelsea ? 'bg-amber-100 text-amber-800' : isClutch ? 'bg-purple-100 text-purple-800' : 'bg-stone-200 text-stone-800'
                  }`}>
                    {p.baseModel} Base
                  </span>
                  <span className="text-[10px] font-medium text-stone-500">
                    {p.steps?.length || 0} Steps
                  </span>
                </div>
                <h4 className="text-xs sm:text-sm font-serif font-bold text-stone-900 truncate" title={p.name}>
                  {p.name}
                </h4>
                <p className="text-[11px] text-stone-500 truncate mt-0.5">
                  Hook: {p.hookSize} &bull; {p.approxYardage}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* ACTIVE PATTERN VIEWER */}
      {activePattern && (
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
          {/* Hero Header Banner */}
          <div className="p-5 sm:p-7 border-b border-stone-100 bg-stone-50/60 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-stone-200 border border-stone-300 shrink-0 shadow-2xs">
                {cleanImageUrl(activePattern.coverImage) ? (
                  <img
                    src={cleanImageUrl(activePattern.coverImage) || undefined}
                    alt={activePattern.name}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={handleImageErrorFallback}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-3xl">
                    {activePattern.baseModel === 'Chelsea' ? '👜' : '👛'}
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-stone-900 text-white">
                    {activePattern.baseModel} Foundation
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                    Difficulty: {activePattern.difficulty}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                    {activePattern.finishedDimensions}
                  </span>
                </div>
                <h3 className="text-xl sm:text-2xl font-serif font-bold text-stone-900">
                  {activePattern.name}
                </h3>
                <p className="text-xs text-stone-600 max-w-2xl mt-1 leading-relaxed">
                  {activePattern.description}
                </p>
              </div>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex items-center gap-2 flex-wrap self-end md:self-center shrink-0">
              <button
                type="button"
                onClick={handleCopyWrittenPattern}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-stone-300 bg-white text-stone-700 hover:bg-stone-100 text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
                title="Copy entire written pattern text to clipboard"
              >
                <Copy size={13} /> Copy Text
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-stone-300 bg-white text-stone-700 hover:bg-stone-100 text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
                title="Print Pattern / Save as PDF"
              >
                <Printer size={13} /> Print Sheet
              </button>

              <button
                type="button"
                onClick={() => handleOpenEditModal(activePattern)}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-stone-900 text-white hover:bg-stone-800 text-xs font-semibold transition-colors cursor-pointer shadow-xs"
              >
                <Pencil size={13} /> Edit Pattern
              </button>
            </div>
          </div>

          {/* Quick Specs Ribbon */}
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-stone-200 border-b border-stone-200 bg-white text-xs">
            <div className="p-3.5 sm:p-4 text-center">
              <span className="text-stone-400 block text-[10px] uppercase font-bold">Recommended Hook</span>
              <span className="font-bold text-stone-900 text-xs sm:text-sm">{activePattern.hookSize}</span>
            </div>
            <div className="p-3.5 sm:p-4 text-center">
              <span className="text-stone-400 block text-[10px] uppercase font-bold">Yarn / Yardage</span>
              <span className="font-bold text-purple-700 text-xs sm:text-sm">{activePattern.approxYardage}</span>
            </div>
            <div className="p-3.5 sm:p-4 text-center">
              <span className="text-stone-400 block text-[10px] uppercase font-bold">Skein Estimate</span>
              <span className="font-bold text-stone-900 text-xs sm:text-sm">{activePattern.skeinsEstimate}</span>
            </div>
            <div className="p-3.5 sm:p-4 text-center">
              <span className="text-stone-400 block text-[10px] uppercase font-bold">Standard Gauge</span>
              <span className="font-bold text-stone-800 text-[11px] sm:text-xs">{activePattern.gauge}</span>
            </div>
          </div>

          {/* Inner Sub-Navigation Tabs */}
          <div className="flex items-center gap-2 p-3 sm:px-6 border-b border-stone-200 bg-stone-50/40 overflow-x-auto">
            <button
              type="button"
              onClick={() => setViewTab('written')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                viewTab === 'written'
                  ? 'bg-stone-900 text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/60'
              }`}
            >
              <BookOpen size={14} /> Written Instructions ({activePattern.steps?.length || 0})
            </button>

            <button
              type="button"
              onClick={() => setViewTab('diagram')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                viewTab === 'diagram'
                  ? 'bg-stone-900 text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/60'
              }`}
            >
              <Layers size={14} /> Picture Pattern &amp; Diagrams
            </button>

            <button
              type="button"
              onClick={() => setViewTab('interactive')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                viewTab === 'interactive'
                  ? 'bg-stone-900 text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/60'
              }`}
            >
              <Clock size={14} /> Row Counter &amp; Tracker
            </button>

            {activePattern.variations && activePattern.variations.length > 0 && (
              <button
                type="button"
                onClick={() => setViewTab('variations')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  viewTab === 'variations'
                    ? 'bg-stone-900 text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/60'
                }`}
              >
                <Sparkles size={14} /> Model Variations ({activePattern.variations.length})
              </button>
            )}

            <button
              type="button"
              onClick={() => setViewTab('specs')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                viewTab === 'specs'
                  ? 'bg-stone-900 text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/60'
              }`}
            >
              🧰 Tools &amp; Abbreviations
            </button>
          </div>

          {/* TAB 1: WRITTEN PATTERN STEPS */}
          {viewTab === 'written' && (
            <div className="p-5 sm:p-7 space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-base font-serif font-bold text-stone-900">
                    Step-by-Step Written Crochet Instructions
                  </h4>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Follow each numbered section in sequence. Keep tight tension on structural base rounds.
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {activePattern.steps.map((step, idx) => (
                  <div
                    key={step.id || idx}
                    className="p-5 rounded-2xl bg-white border border-stone-200 shadow-2xs hover:border-stone-300 transition-all space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-stone-100">
                      <div className="flex items-center gap-2.5">
                        <span className="w-7 h-7 rounded-xl bg-stone-900 text-white font-mono font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                          {idx + 1}
                        </span>
                        <div>
                          <h5 className="text-sm font-bold text-stone-900">
                            {step.sectionTitle}
                          </h5>
                          {step.roundsOrRows && (
                            <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200/60 inline-block mt-0.5">
                              {step.roundsOrRows}
                            </span>
                          )}
                        </div>
                      </div>

                      {step.stitchCount && (
                        <span className="inline-flex items-center gap-1 text-xs font-mono font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 shrink-0">
                          <CheckCircle2 size={12} /> {step.stitchCount}
                        </span>
                      )}
                    </div>

                    {/* Step Instruction Text */}
                    <div className="text-xs sm:text-sm text-stone-700 leading-relaxed whitespace-pre-line font-normal">
                      {step.instruction}
                    </div>

                    {/* Pro Tip Box */}
                    {step.tips && (
                      <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200/70 text-xs text-amber-900 flex items-start gap-2">
                        <span className="text-sm">💡</span>
                        <div>
                          <strong className="font-semibold">Pro Tip: </strong>
                          <span>{step.tips}</span>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: PICTURE PATTERN & VISUAL DIAGRAMS */}
          {viewTab === 'diagram' && (
            <div className="p-5 sm:p-7 space-y-6">
              <div>
                <h4 className="text-base font-serif font-bold text-stone-900">
                  Visual Blueprint &amp; Picture Pattern Guide
                </h4>
                <p className="text-xs text-stone-500 mt-0.5">
                  Vector blueprints and dimensional layout illustrations for <strong>{activePattern.name}</strong>.
                </p>
              </div>

              {/* Vector Diagram Component */}
              <BagPatternDiagram
                diagramType={activePattern.diagramType}
                patternName={activePattern.name}
              />

              {/* Step Photo Showcase Gallery */}
              {activePattern.stepPhotos && activePattern.stepPhotos.length > 0 && (
                <div className="mt-6 pt-6 border-t border-stone-200">
                  <h5 className="text-sm font-bold text-stone-900 mb-3 flex items-center gap-2">
                    <ImageIcon size={16} /> Reference Photos &amp; Stitch Swatches
                  </h5>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {activePattern.stepPhotos.map(photo => (
                      <div key={photo.id} className="rounded-xl overflow-hidden border border-stone-200 bg-stone-50">
                        <img
                          src={photo.imageUrl}
                          alt={photo.title}
                          className="w-full h-44 object-cover"
                          referrerPolicy="no-referrer"
                          onError={handleImageErrorFallback}
                        />
                        <div className="p-3">
                          <h6 className="text-xs font-bold text-stone-900">{photo.title}</h6>
                          {photo.caption && <p className="text-[11px] text-stone-500 mt-0.5">{photo.caption}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: INTERACTIVE ACTIVE CRAFTING TRACKER */}
          {viewTab === 'interactive' && (
            <div className="p-5 sm:p-7 space-y-6">
              {/* Progress Summary Card */}
              <div className="p-5 rounded-2xl bg-gradient-to-r from-stone-900 to-stone-800 text-white flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 shadow-md">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                    Live Workshop Mode
                  </span>
                  <h4 className="text-lg font-serif font-bold text-white mt-0.5">
                    {activePattern.name} Active Tracker
                  </h4>
                  <p className="text-xs text-stone-300 mt-1">
                    Mark off completed sections and track your working round count in real time.
                  </p>
                </div>

                <div className="flex items-center gap-4 bg-white/10 p-3 rounded-xl border border-white/10 shrink-0">
                  <div className="text-center">
                    <span className="text-2xl font-bold font-mono text-white">{progressPercent}%</span>
                    <span className="block text-[10px] text-stone-300 uppercase font-semibold">Completed</span>
                  </div>
                  <div className="w-24 bg-stone-700 rounded-full h-2.5 overflow-hidden">
                    <div
                      className="bg-amber-400 h-2.5 rounded-full transition-all duration-500"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Step Checklist with live Checkbox and Round Counters */}
              <div className="space-y-3">
                {activePattern.steps.map((step, idx) => {
                  const stepKey = `${activePattern.id}_${step.id}`;
                  const isDone = Boolean(completedSteps[stepKey]);
                  const currentRounds = activeRoundCount[stepKey] || 0;

                  return (
                    <div
                      key={step.id || idx}
                      className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                        isDone
                          ? 'bg-emerald-50/60 border-emerald-300 opacity-90'
                          : 'bg-white border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            setCompletedSteps(prev => ({
                              ...prev,
                              [stepKey]: !isDone
                            }));
                          }}
                          className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition-colors cursor-pointer ${
                            isDone
                              ? 'bg-emerald-600 text-white shadow-2xs'
                              : 'border-2 border-stone-300 hover:border-stone-500 bg-white'
                          }`}
                        >
                          {isDone && <Check size={14} className="stroke-[3]" />}
                        </button>

                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`text-xs font-bold ${isDone ? 'line-through text-emerald-900' : 'text-stone-900'}`}>
                              {idx + 1}. {step.sectionTitle}
                            </span>
                            {step.roundsOrRows && (
                              <span className="text-[10px] font-semibold text-stone-500 bg-stone-100 px-2 py-0.5 rounded">
                                {step.roundsOrRows}
                              </span>
                            )}
                          </div>
                          <p className={`text-xs mt-1 line-clamp-2 ${isDone ? 'text-emerald-700/80' : 'text-stone-600'}`}>
                            {step.instruction}
                          </p>
                        </div>
                      </div>

                      {/* Working Round Incrementer */}
                      <div className="flex items-center gap-2 self-end sm:self-center shrink-0 bg-stone-50 p-1.5 rounded-xl border border-stone-200">
                        <span className="text-[11px] font-semibold text-stone-500 px-1">Round/Row:</span>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveRoundCount(prev => ({
                              ...prev,
                              [stepKey]: Math.max(0, (prev[stepKey] || 0) - 1)
                            }));
                          }}
                          className="w-6 h-6 rounded bg-white text-stone-700 hover:bg-stone-200 font-bold text-xs flex items-center justify-center border border-stone-200 shadow-2xs cursor-pointer"
                        >
                          -
                        </button>
                        <span className="w-8 text-center font-mono font-bold text-xs text-stone-900">
                          {currentRounds}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveRoundCount(prev => ({
                              ...prev,
                              [stepKey]: (prev[stepKey] || 0) + 1
                            }));
                          }}
                          className="w-6 h-6 rounded bg-stone-900 text-white hover:bg-stone-800 font-bold text-xs flex items-center justify-center shadow-2xs cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: MODEL VARIATIONS */}
          {viewTab === 'variations' && activePattern.variations && (
            <div className="p-5 sm:p-7 space-y-6">
              <div>
                <h4 className="text-base font-serif font-bold text-stone-900">
                  {activePattern.baseModel} Silhouette &amp; Style Variations
                </h4>
                <p className="text-xs text-stone-500 mt-0.5">
                  How to easily adapt this base blueprint for Mini sizes, Double oversized silhouettes, and accent finishes.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {activePattern.variations.map(v => (
                  <div key={v.id} className="p-5 rounded-2xl bg-stone-50/70 border border-stone-200 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h5 className="text-sm font-serif font-bold text-stone-900">{v.title}</h5>
                      {v.badgeText && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-stone-900 text-white">
                          {v.badgeText}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-stone-600 leading-relaxed">{v.description}</p>
                    
                    <div className="space-y-1.5 pt-2 border-t border-stone-200">
                      <span className="text-[11px] font-bold text-stone-700 block">Stitch Adjustments:</span>
                      {v.adjustments.map((adj, i) => (
                        <div key={i} className="text-xs text-stone-700 flex items-start gap-1.5">
                          <ArrowRight size={13} className="text-amber-600 shrink-0 mt-0.5" />
                          <span>{adj}</span>
                        </div>
                      ))}
                    </div>

                    {v.materialsAdjustment && (
                      <div className="p-2.5 rounded-lg bg-white border border-stone-200 text-xs text-purple-900 font-semibold">
                        🧶 {v.materialsAdjustment}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: TOOLS & ABBREVIATIONS */}
          {viewTab === 'specs' && (
            <div className="p-5 sm:p-7 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Required Materials & Tools */}
                <div className="space-y-4">
                  <h4 className="text-sm font-serif font-bold text-stone-900 flex items-center gap-2">
                    📦 Required Materials Checklist
                  </h4>
                  <ul className="space-y-2 text-xs text-stone-700">
                    {activePattern.materialsRequired.map((mat, i) => (
                      <li key={i} className="flex items-center gap-2 p-2 rounded-lg bg-stone-50 border border-stone-200">
                        <Check size={13} className="text-emerald-600 shrink-0" />
                        <span>{mat}</span>
                      </li>
                    ))}
                  </ul>

                  <h4 className="text-sm font-serif font-bold text-stone-900 pt-2 flex items-center gap-2">
                    🛠️ Recommended Tools
                  </h4>
                  <ul className="space-y-2 text-xs text-stone-700">
                    {activePattern.toolsRequired.map((tool, i) => (
                      <li key={i} className="flex items-center gap-2 p-2 rounded-lg bg-stone-50 border border-stone-200">
                        <span className="text-xs">🔧</span>
                        <span>{tool}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Stitch Glossary / Abbreviations */}
                <div className="space-y-3">
                  <h4 className="text-sm font-serif font-bold text-stone-900 flex items-center gap-2">
                    📖 Stitch Abbreviations Glossary
                  </h4>
                  <div className="space-y-2">
                    {activePattern.abbreviations.map((abbr, i) => (
                      <div key={i} className="p-2.5 rounded-lg bg-stone-50 border border-stone-200 text-xs">
                        <strong className="font-mono font-bold text-stone-900">{abbr.term}: </strong>
                        <span className="text-stone-600">{abbr.definition}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* EDIT / CREATE PATTERN MODAL */}
      {isEditingModalOpen && (
        <div 
          className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          onClick={() => setIsEditingModalOpen(false)}
        >
          <div 
            className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl border border-stone-200 my-auto max-h-[90vh] flex flex-col overflow-hidden animate-scaleIn"
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-5 border-b border-stone-200 flex items-center justify-between bg-stone-50/80">
              <div>
                <h3 className="text-lg font-serif font-bold text-stone-900">
                  {editingPatternId ? '✏️ Edit Bag Pattern' : '✨ Create New Base Bag Pattern'}
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">Customize written stitch steps, dimensions, and cover photo</p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditingModalOpen(false)}
                className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Form Body */}
            <div className="p-5 sm:p-6 overflow-y-auto flex-1">
              <form id="pattern-edit-form" onSubmit={handleSavePatternForm} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Pattern Name</label>
                    <input
                      type="text"
                      value={formName}
                      onChange={e => setFormName(e.target.value)}
                      required
                      placeholder="e.g. The Chelsea Base Bag Pattern"
                      className="w-full border border-stone-300 rounded-xl px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Base Model Category</label>
                    <select
                      value={formBaseModel}
                      onChange={e => setFormBaseModel(e.target.value as any)}
                      className="w-full border border-stone-300 rounded-xl px-3 py-2 text-xs bg-white cursor-pointer"
                    >
                      <option value="Chelsea">Chelsea</option>
                      <option value="Sam Clutch">Sam Clutch</option>
                      <option value="Custom">Custom Silhouette</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Hook Size</label>
                    <input
                      type="text"
                      value={formHookSize}
                      onChange={e => setFormHookSize(e.target.value)}
                      placeholder="e.g. 6.0mm"
                      className="w-full border border-stone-300 rounded-xl px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Approx Yardage</label>
                    <input
                      type="text"
                      value={formYardage}
                      onChange={e => setFormYardage(e.target.value)}
                      placeholder="e.g. 260 yds"
                      className="w-full border border-stone-300 rounded-xl px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Skeins Count</label>
                    <input
                      type="text"
                      value={formSkeins}
                      onChange={e => setFormSkeins(e.target.value)}
                      placeholder="e.g. 3 skeins"
                      className="w-full border border-stone-300 rounded-xl px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Difficulty</label>
                    <select
                      value={formDifficulty}
                      onChange={e => setFormDifficulty(e.target.value as any)}
                      className="w-full border border-stone-300 rounded-xl px-2.5 py-1.5 text-xs bg-white cursor-pointer"
                    >
                      <option value="Beginner">Beginner</option>
                      <option value="Advanced Beginner">Advanced Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced">Advanced</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Finished Dimensions</label>
                    <input
                      type="text"
                      value={formDimensions}
                      onChange={e => setFormDimensions(e.target.value)}
                      placeholder="e.g. 10.5&quot; W x 8.5&quot; H x 3.5&quot; D"
                      className="w-full border border-stone-300 rounded-xl px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Gauge</label>
                    <input
                      type="text"
                      value={formGauge}
                      onChange={e => setFormGauge(e.target.value)}
                      placeholder="e.g. 10 sc x 9 rows = 4&quot; x 4&quot;"
                      className="w-full border border-stone-300 rounded-xl px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>

                {/* Cover Image */}
                <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
                  <label className="block text-xs font-semibold text-stone-700 mb-2">Cover Pattern Photo</label>
                  <div className="flex items-center gap-3">
                    {formCoverImage ? (
                      <div className="w-14 h-14 rounded-lg overflow-hidden border border-stone-300 shrink-0">
                        <img src={formCoverImage} alt="Cover" className="w-full h-full object-cover" />
                      </div>
                    ) : (
                      <div className="w-14 h-14 rounded-lg border border-dashed border-stone-300 bg-white flex items-center justify-center text-stone-400 shrink-0">
                        <ImageIcon size={18} />
                      </div>
                    )}
                    <div className="flex-1 space-y-1.5">
                      <input
                        type="text"
                        value={formCoverImage}
                        onChange={e => setFormCoverImage(e.target.value)}
                        placeholder="Image URL or upload a file..."
                        className="w-full border border-stone-300 rounded-lg px-2.5 py-1 text-xs bg-white"
                      />
                      <input
                        type="file"
                        ref={coverFileRef}
                        onChange={handleCoverUpload}
                        accept="image/*"
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => coverFileRef.current?.click()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-stone-300 rounded-lg text-xs font-medium text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer shadow-2xs"
                      >
                        <Upload size={11} /> Upload Photo
                      </button>
                    </div>
                  </div>
                </div>

                {/* Description */}
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Pattern Overview Description</label>
                  <textarea
                    value={formDescription}
                    onChange={e => setFormDescription(e.target.value)}
                    rows={2}
                    placeholder="Short description of the bag construction and stitch pattern."
                    className="w-full border border-stone-300 rounded-xl p-2.5 text-xs"
                  />
                </div>

                {/* Steps Editor */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-semibold text-stone-700">
                      Pattern Sections &amp; Steps ({formSteps.length})
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setFormSteps([
                          ...formSteps,
                          {
                            id: `step_${Date.now()}`,
                            sectionTitle: `Section ${formSteps.length + 1}: Step Title`,
                            roundsOrRows: 'Rounds 1 - 4',
                            instruction: 'Instruction details...',
                            stitchCount: '56 sts'
                          }
                        ]);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:text-amber-800 cursor-pointer"
                    >
                      <Plus size={13} /> Add Step
                    </button>
                  </div>

                  <div className="space-y-3">
                    {formSteps.map((step, idx) => (
                      <div key={step.id || idx} className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-stone-800">Step {idx + 1}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setFormSteps(formSteps.filter((_, i) => i !== idx));
                            }}
                            className="text-stone-400 hover:text-red-600 transition-colors cursor-pointer"
                            title="Remove Step"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={step.sectionTitle}
                            onChange={e => {
                              const next = [...formSteps];
                              next[idx].sectionTitle = e.target.value;
                              setFormSteps(next);
                            }}
                            placeholder="Section Title (e.g. Solid Oval Base)"
                            className="border border-stone-300 rounded-lg px-2.5 py-1 text-xs bg-white"
                          />
                          <input
                            type="text"
                            value={step.roundsOrRows || ''}
                            onChange={e => {
                              const next = [...formSteps];
                              next[idx].roundsOrRows = e.target.value;
                              setFormSteps(next);
                            }}
                            placeholder="Rounds / Rows (e.g. Rnds 1 - 4)"
                            className="border border-stone-300 rounded-lg px-2.5 py-1 text-xs bg-white"
                          />
                        </div>

                        <textarea
                          value={step.instruction}
                          onChange={e => {
                            const next = [...formSteps];
                            next[idx].instruction = e.target.value;
                            setFormSteps(next);
                          }}
                          rows={3}
                          placeholder="Detailed stitch-by-stitch instruction..."
                          className="w-full border border-stone-300 rounded-lg p-2 text-xs bg-white"
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={step.stitchCount || ''}
                            onChange={e => {
                              const next = [...formSteps];
                              next[idx].stitchCount = e.target.value;
                              setFormSteps(next);
                            }}
                            placeholder="Stitch Count (e.g. 56 sts)"
                            className="border border-stone-300 rounded-lg px-2.5 py-1 text-xs bg-white"
                          />
                          <input
                            type="text"
                            value={step.tips || ''}
                            onChange={e => {
                              const next = [...formSteps];
                              next[idx].tips = e.target.value;
                              setFormSteps(next);
                            }}
                            placeholder="Pro Tip / Hint..."
                            className="border border-stone-300 rounded-lg px-2.5 py-1 text-xs bg-white"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Modal Footer */}
                <div className="flex items-center justify-between gap-3 pt-4 border-t border-stone-200">
                  {editingPatternId ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Delete pattern "${formName}"?`)) {
                          onDeletePattern(editingPatternId);
                          setIsEditingModalOpen(false);
                        }
                      }}
                      className="text-xs font-semibold text-red-600 hover:text-red-700 cursor-pointer"
                    >
                      Delete Pattern
                    </button>
                  ) : <div />}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsEditingModalOpen(false)}
                      className="px-4 py-2 rounded-xl text-xs font-medium text-stone-600 hover:bg-stone-100 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="bg-stone-900 text-white px-5 py-2 rounded-xl text-xs font-semibold hover:bg-stone-800 transition-colors shadow-xs cursor-pointer"
                    >
                      {editingPatternId ? 'Save Pattern Changes' : 'Create Pattern'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
