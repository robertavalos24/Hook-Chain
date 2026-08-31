import React, { useState, useMemo } from 'react';
import { Material, Recipe } from '../../types';
import { findMaterial } from '../../store';
import { Sparkles, Package, AlertTriangle, CheckCircle2, ChevronRight, X, ArrowRight, Layers, ShoppingBag } from 'lucide-react';
import { getMaterialColorSwatch } from '../../utils/colorSwatchHelper';

interface ProjectYieldCalculatorProps {
  materials: Material[];
  recipes: Recipe[];
  onSelectMaterial?: (materialId: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

export interface RecipeYieldInfo {
  recipe: Recipe;
  maxUnits: number;
  bottleneckMaterial?: Material;
  bottleneckNeeded?: number;
  bottleneckStock?: number;
  allRequirementsMet: boolean;
  materialDetails: {
    material: Material | null;
    materialId: string;
    requiredQty: number;
    currentStock: number;
    canMakeForThisMat: number;
  }[];
}

export function calculateAllRecipeYields(recipes: Recipe[], materials: Material[]): RecipeYieldInfo[] {
  return recipes.map(recipe => {
    const details = (recipe.materials || []).map(rm => {
      const mat = findMaterial(materials, rm.materialId);
      const stock = mat ? (mat.stock || 0) : 0;
      const reqQty = rm.quantity || 1;
      const canMake = reqQty > 0 ? Math.floor(stock / reqQty) : 999;

      return {
        material: mat,
        materialId: rm.materialId,
        requiredQty: reqQty,
        currentStock: stock,
        canMakeForThisMat: canMake,
      };
    });

    if (details.length === 0) {
      return {
        recipe,
        maxUnits: 0,
        allRequirementsMet: false,
        materialDetails: [],
      };
    }

    let minYield = Infinity;
    let bottleneckItem = details[0];

    details.forEach(d => {
      if (d.canMakeForThisMat < minYield) {
        minYield = d.canMakeForThisMat;
        bottleneckItem = d;
      }
    });

    const maxUnits = minYield === Infinity ? 0 : minYield;

    return {
      recipe,
      maxUnits,
      bottleneckMaterial: bottleneckItem?.material || undefined,
      bottleneckNeeded: bottleneckItem?.requiredQty,
      bottleneckStock: bottleneckItem?.currentStock,
      allRequirementsMet: maxUnits > 0,
      materialDetails: details,
    };
  });
}

/**
 * Returns list of recipes that require a given material ID
 */
export function getRecipesUsingMaterial(materialId: string, recipes: Recipe[]): { recipe: Recipe; quantityNeeded: number }[] {
  const matching: { recipe: Recipe; quantityNeeded: number }[] = [];
  recipes.forEach(r => {
    const item = (r.materials || []).find(rm => rm.materialId === materialId);
    if (item) {
      matching.push({ recipe: r, quantityNeeded: item.quantity || 1 });
    }
  });
  return matching;
}

export function ProjectYieldCalculatorModal({
  materials,
  recipes,
  onSelectMaterial,
  isOpen,
  onClose,
}: ProjectYieldCalculatorProps) {
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);

  const yields = useMemo(() => {
    const calculated = calculateAllRecipeYields(recipes, materials);
    // Sort so recipes with most craftable bags come first
    return calculated.sort((a, b) => b.maxUnits - a.maxUnits);
  }, [recipes, materials]);

  const totalCraftableProjects = useMemo(() => {
    return yields.reduce((sum, y) => sum + y.maxUnits, 0);
  }, [yields]);

  const selectedYield = useMemo(() => {
    return yields.find(y => y.recipe.id === selectedRecipeId) || yields[0] || null;
  }, [yields, selectedRecipeId]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-900/60 backdrop-blur-xs animate-fadeIn">
      <div 
        className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-stone-200 overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4.5 border-b border-stone-200 flex items-center justify-between bg-stone-50/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center shadow-2xs">
              <Sparkles size={20} className="text-amber-700 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-serif font-bold text-stone-900">
                  Project Yield &amp; "Bags You Can Make Today"
                </h2>
                <span className="bg-amber-100 text-amber-900 text-[11px] font-bold px-2 py-0.5 rounded-full border border-amber-200">
                  Live Stock Engine
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Real-time crafting capacity calculated by comparing required recipe formulas against on-hand workshop inventory.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-full transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Overview Stats Bar */}
        <div className="px-6 py-3 bg-amber-50/40 border-b border-amber-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-4">
            <div>
              <span className="text-stone-500 font-medium">Total Craftable Now: </span>
              <span className="font-bold text-stone-900 text-sm">
                {totalCraftableProjects} total units
              </span>
            </div>
            <div className="hidden sm:block text-stone-300">|</div>
            <div className="hidden sm:flex items-center gap-1.5 text-stone-600">
              <CheckCircle2 size={13} className="text-emerald-600" />
              <span>{yields.filter(y => y.maxUnits > 0).length} of {recipes.length} recipes ready to craft</span>
            </div>
          </div>
          <span className="text-[11px] text-amber-800 font-semibold bg-amber-100/80 px-2.5 py-0.5 rounded-lg border border-amber-200">
            ⚡ Instant Bottleneck Detection
          </span>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Recipe List */}
          <div className="lg:col-span-5 space-y-2.5">
            <h3 className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-2 flex items-center justify-between">
              <span>Bag Recipes ({recipes.length})</span>
              <span className="text-[10px] text-stone-400 font-normal">Click to inspect formula</span>
            </h3>

            {yields.map(y => {
              const isSelected = selectedYield?.recipe.id === y.recipe.id;
              const isReady = y.maxUnits > 0;

              return (
                <button
                  key={y.recipe.id}
                  type="button"
                  onClick={() => setSelectedRecipeId(y.recipe.id)}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-stone-900 text-white border-stone-900 shadow-md ring-2 ring-stone-900/20'
                      : isReady
                      ? 'bg-white hover:bg-stone-50 border-stone-200 text-stone-900 shadow-2xs'
                      : 'bg-stone-50/80 hover:bg-stone-100/80 border-stone-200/80 text-stone-600 opacity-80'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className={`font-semibold text-sm truncate ${isSelected ? 'text-white' : 'text-stone-900'}`}>
                        {y.recipe.name}
                      </span>
                    </div>
                    
                    <div className="mt-1 flex items-center gap-2 text-[11px]">
                      {isReady ? (
                        <span className={`inline-flex items-center gap-1 font-bold ${
                          isSelected ? 'text-emerald-300' : 'text-emerald-700'
                        }`}>
                          <CheckCircle2 size={12} />
                          <span>{y.maxUnits} {y.maxUnits === 1 ? 'bag' : 'bags'} craftable</span>
                        </span>
                      ) : (
                        <span className={`inline-flex items-center gap-1 font-semibold ${
                          isSelected ? 'text-rose-300' : 'text-rose-600'
                        }`}>
                          <AlertTriangle size={12} />
                          <span>Needs Restock</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-2">
                    <span className={`text-xs px-2.5 py-1 rounded-xl font-bold ${
                      isSelected
                        ? 'bg-stone-800 text-amber-300 border border-stone-700'
                        : isReady
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}>
                      {y.maxUnits} ready
                    </span>
                    <ChevronRight size={15} className={isSelected ? 'text-stone-400' : 'text-stone-300'} />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Selected Recipe Deep Dive */}
          <div className="lg:col-span-7 bg-stone-50 rounded-2xl p-5 border border-stone-200/80 flex flex-col">
            {selectedYield ? (
              <>
                {/* Selected Recipe Header */}
                <div className="pb-4 border-b border-stone-200">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h4 className="text-lg font-serif font-bold text-stone-900">
                        {selectedYield.recipe.name}
                      </h4>
                      <p className="text-xs text-stone-500 mt-0.5">
                        Base Retail Target: ${selectedYield.recipe.targetRetailPrice?.toFixed(2) || '0.00'} &bull; ${(selectedYield.recipe.targetRetailPrice || 0) > 0 ? `Target Margin: 50%+` : ''}
                      </p>
                    </div>

                    <div className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-2xs border ${
                      selectedYield.maxUnits > 0
                        ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                        : 'bg-rose-50 text-rose-900 border-rose-200'
                    }`}>
                      {selectedYield.maxUnits > 0 ? (
                        <>
                          <CheckCircle2 size={15} className="text-emerald-600" />
                          <span>Ready: {selectedYield.maxUnits} Complete Units</span>
                        </>
                      ) : (
                        <>
                          <AlertTriangle size={15} className="text-rose-600" />
                          <span>0 Complete Units (Restock Required)</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Bottleneck Warning Box */}
                  {selectedYield.bottleneckMaterial && (
                    <div className={`mt-3.5 p-3 rounded-xl text-xs flex items-start gap-2.5 border ${
                      selectedYield.maxUnits > 0
                        ? 'bg-amber-50/80 text-amber-950 border-amber-200'
                        : 'bg-rose-50/90 text-rose-950 border-rose-200'
                    }`}>
                      <AlertTriangle size={16} className={`shrink-0 mt-0.5 ${
                        selectedYield.maxUnits > 0 ? 'text-amber-700' : 'text-rose-600'
                      }`} />
                      <div>
                        <span className="font-bold">
                          {selectedYield.maxUnits > 0 ? 'Limiting Component:' : 'Missing Bottleneck Material:'}
                        </span>{' '}
                        <span className="font-semibold">{selectedYield.bottleneckMaterial.name}</span>
                        <div className="text-[11px] opacity-90 mt-0.5">
                          Currently on hand: <strong>{selectedYield.bottleneckStock} {selectedYield.bottleneckMaterial.unit}</strong> (requires {selectedYield.bottleneckNeeded} per bag). To make {selectedYield.maxUnits + 5} bags, restock +{5 * (selectedYield.bottleneckNeeded || 1)} {selectedYield.bottleneckMaterial.unit}.
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Bill of Materials Breakdown Table */}
                <div className="mt-4 flex-1">
                  <h5 className="text-xs font-bold text-stone-600 uppercase tracking-wider mb-2">
                    Required Recipe Ingredients &amp; Stock Balance
                  </h5>

                  <div className="space-y-2">
                    {selectedYield.materialDetails.map((detail, idx) => {
                      const swatch = detail.material ? getMaterialColorSwatch(detail.material) : null;
                      const isShortage = detail.canMakeForThisMat === selectedYield.maxUnits;
                      const hasZero = detail.currentStock <= 0;

                      return (
                        <div
                          key={detail.materialId || idx}
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-3 text-xs transition-colors ${
                            hasZero
                              ? 'bg-rose-50/50 border-rose-200 text-rose-900'
                              : isShortage
                              ? 'bg-amber-50/40 border-amber-200/80 text-stone-900'
                              : 'bg-white border-stone-200/80 text-stone-800'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            {swatch ? (
                              <div 
                                className="w-4 h-4 rounded-full shrink-0 border shadow-2xs"
                                style={{
                                  backgroundColor: swatch.hex,
                                  borderColor: swatch.isLight ? 'rgba(0,0,0,0.15)' : 'transparent',
                                }}
                                title={swatch.name}
                              />
                            ) : (
                              <div className="w-4 h-4 rounded-full bg-stone-200 shrink-0 flex items-center justify-center">
                                <Package size={10} className="text-stone-500" />
                              </div>
                            )}

                            <div className="min-w-0 truncate">
                              <span className="font-semibold text-stone-900 truncate block">
                                {detail.material?.name || `Material ID: ${detail.materialId}`}
                              </span>
                              <span className="text-[10px] text-stone-500 block">
                                Formula requires: {detail.requiredQty} {detail.material?.unit || 'units'} / bag
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0 text-right">
                            <div>
                              <div className="font-bold text-stone-900 text-xs">
                                {detail.currentStock} {detail.material?.unit || 'units'}
                              </div>
                              <div className="text-[10px] text-stone-400">
                                in inventory
                              </div>
                            </div>

                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                              detail.canMakeForThisMat === 0
                                ? 'bg-rose-100 text-rose-800 border-rose-200'
                                : detail.canMakeForThisMat < 3
                                ? 'bg-amber-100 text-amber-900 border-amber-200'
                                : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                            }`}>
                              Yields {detail.canMakeForThisMat}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-stone-400">
                <ShoppingBag size={32} className="mb-2 opacity-40" />
                <p className="text-xs">Select a recipe from the list to view its real-time crafting yield.</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-stone-50 border-t border-stone-200 flex items-center justify-between text-xs">
          <span className="text-stone-500">
            Yield recalculates automatically when you update your material inventory counts.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
