import React, { useMemo } from 'react';
import { Material, Recipe, Order } from '../../types';
import { DollarSign, PieChart, TrendingUp, Sparkles, Package, AlertCircle, ArrowUpRight, BarChart2 } from 'lucide-react';
import { getMaterialColorSwatch } from '../../utils/colorSwatchHelper';

interface CapitalValuationAnalyticsProps {
  materials: Material[];
  recipes: Recipe[];
  orders?: Order[];
  onSelectCategory?: (category: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

export function CapitalValuationAnalyticsModal({
  materials,
  recipes,
  orders = [],
  onSelectCategory,
  isOpen,
  onClose,
}: CapitalValuationAnalyticsProps) {
  // Aggregate financial metrics
  const analytics = useMemo(() => {
    let totalStudioValue = 0;
    let totalItemsCount = 0;
    let totalUnitsCount = 0;

    const categoryMap = new Map<string, { value: number; count: number; units: number }>();
    const itemValuations: { material: Material; value: number; stock: number }[] = [];

    // Check which materials are used in recipes or active orders
    const usedMaterialIds = new Set<string>();
    recipes.forEach(r => {
      (r.materials || []).forEach(rm => usedMaterialIds.add(rm.materialId));
    });
    orders.forEach(o => {
      (o.actualMaterials || []).forEach(rm => usedMaterialIds.add(rm.materialId));
    });

    let activeStockCapital = 0;
    let idleStockCapital = 0;
    let idleItemsCount = 0;

    materials.forEach(m => {
      const stock = m.stock || 0;
      const cost = m.unitCost || 0;
      const itemVal = stock * cost;

      totalStudioValue += itemVal;
      totalItemsCount += 1;
      totalUnitsCount += stock;

      const cat = m.category || 'Other';
      const catStat = categoryMap.get(cat) || { value: 0, count: 0, units: 0 };
      catStat.value += itemVal;
      catStat.count += 1;
      catStat.units += stock;
      categoryMap.set(cat, catStat);

      if (usedMaterialIds.has(m.id)) {
        activeStockCapital += itemVal;
      } else {
        idleStockCapital += itemVal;
        if (stock > 0) idleItemsCount += 1;
      }

      itemValuations.push({
        material: m,
        value: itemVal,
        stock,
      });
    });

    // Sort categories by capital invested
    const sortedCategories = Array.from(categoryMap.entries())
      .map(([name, data]) => ({
        name,
        value: data.value,
        count: data.count,
        units: data.units,
        percent: totalStudioValue > 0 ? (data.value / totalStudioValue) * 100 : 0,
      }))
      .sort((a, b) => b.value - a.value);

    // Top 5 Capital Heavyweights
    const topCapitalItems = [...itemValuations]
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);

    const avgUnitCost = totalUnitsCount > 0 ? totalStudioValue / totalUnitsCount : 0;

    return {
      totalStudioValue,
      totalItemsCount,
      totalUnitsCount,
      avgUnitCost,
      sortedCategories,
      topCapitalItems,
      activeStockCapital,
      idleStockCapital,
      idleItemsCount,
      activePercent: totalStudioValue > 0 ? (activeStockCapital / totalStudioValue) * 100 : 0,
    };
  }, [materials, recipes, orders]);

  if (!isOpen) return null;

  // Modern category color mapping for visual bars
  const getCategoryBarColor = (index: number) => {
    const colors = [
      'bg-purple-600',
      'bg-amber-500',
      'bg-emerald-600',
      'bg-rose-500',
      'bg-sky-500',
      'bg-indigo-500',
      'bg-stone-500',
    ];
    return colors[index % colors.length];
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-900/60 backdrop-blur-xs animate-fadeIn">
      <div 
        className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-stone-200 overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4.5 border-b border-stone-200 flex items-center justify-between bg-stone-50/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 border border-emerald-300 text-emerald-900 flex items-center justify-center shadow-2xs">
              <DollarSign size={20} className="text-emerald-700" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-serif font-bold text-stone-900">
                  Capital &amp; Inventory Valuation Analytics
                </h2>
                <span className="bg-emerald-100 text-emerald-900 text-[11px] font-bold px-2 py-0.5 rounded-full border border-emerald-200">
                  Asset Intelligence
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Understand where your workshop capital is invested, active vs. idle reserves, and asset distribution.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-full transition-colors cursor-pointer"
          >
            &times;
          </button>
        </div>

        {/* Top 3 High-Level Metric Tiles */}
        <div className="px-6 py-4 bg-emerald-50/30 border-b border-emerald-100/70 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white p-3.5 rounded-2xl border border-stone-200 shadow-2xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">Total Inventory Value</span>
            <div className="text-xl sm:text-2xl font-serif font-bold text-emerald-900 mt-0.5">
              ${analytics.totalStudioValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <span className="text-[11px] text-stone-400">{analytics.totalUnitsCount.toFixed(0)} total units on hand</span>
          </div>

          <div className="bg-white p-3.5 rounded-2xl border border-stone-200 shadow-2xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-purple-600 block">Active Formula Capital</span>
            <div className="text-xl sm:text-2xl font-serif font-bold text-purple-950 mt-0.5">
              ${analytics.activeStockCapital.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <span className="text-[11px] text-purple-700 font-semibold">{analytics.activePercent.toFixed(1)}% tied to bag recipes</span>
          </div>

          <div className="bg-white p-3.5 rounded-2xl border border-stone-200 shadow-2xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 block">Idle / Surplus Stock</span>
            <div className="text-xl sm:text-2xl font-serif font-bold text-amber-950 mt-0.5">
              ${analytics.idleStockCapital.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <span className="text-[11px] text-amber-800 font-medium">{analytics.idleItemsCount} unlinked supply items</span>
          </div>

          <div className="bg-white p-3.5 rounded-2xl border border-stone-200 shadow-2xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">Avg Capital / Unit</span>
            <div className="text-xl sm:text-2xl font-serif font-bold text-stone-800 mt-0.5">
              ${analytics.avgUnitCost.toFixed(2)}
            </div>
            <span className="text-[11px] text-stone-400">across {analytics.totalItemsCount} catalog items</span>
          </div>
        </div>

        {/* Scrollable Analytics Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* 1. Category Capital Breakdown */}
          <div className="bg-stone-50 rounded-2xl p-5 border border-stone-200">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-bold text-stone-900">Capital Distribution by Category</h3>
                <p className="text-xs text-stone-500">Breakdown of inventory asset valuation by supply classification.</p>
              </div>
              <span className="text-xs font-semibold text-stone-600 bg-white px-2.5 py-1 rounded-xl border border-stone-200 shadow-2xs">
                {analytics.sortedCategories.length} Categories
              </span>
            </div>

            {/* Segmented Distribution Bar */}
            <div className="w-full h-4 bg-stone-200 rounded-full overflow-hidden flex mb-4 shadow-inner">
              {analytics.sortedCategories.map((cat, idx) => (
                <div
                  key={cat.name}
                  className={`${getCategoryBarColor(idx)} transition-all duration-300`}
                  style={{ width: `${Math.max(1, cat.percent)}%` }}
                  title={`${cat.name}: $${cat.value.toFixed(2)} (${cat.percent.toFixed(1)}%)`}
                />
              ))}
            </div>

            {/* Category Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {analytics.sortedCategories.map((cat, idx) => (
                <div
                  key={cat.name}
                  className="bg-white p-3.5 rounded-xl border border-stone-200 shadow-2xs flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${getCategoryBarColor(idx)}`} />
                      <span className="font-semibold text-xs text-stone-900 truncate">{cat.name}</span>
                    </div>
                    <div className="text-[11px] text-stone-400 mt-0.5">
                      {cat.count} items &bull; {cat.units.toFixed(0)} units
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-bold text-stone-900 text-xs font-mono">
                      ${cat.value.toFixed(2)}
                    </div>
                    <div className="text-[10px] text-emerald-700 font-semibold">
                      {cat.percent.toFixed(1)}% of total
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 2. Top 6 Capital Heavyweights */}
          <div className="bg-white rounded-2xl p-5 border border-stone-200 shadow-2xs">
            <div className="flex items-center justify-between mb-3.5">
              <div>
                <h3 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
                  <Sparkles size={15} className="text-amber-500" />
                  <span>Top Capital Heavyweights</span>
                </h3>
                <p className="text-xs text-stone-500">Materials representing the highest capital commitments in the studio.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {analytics.topCapitalItems.map((item, idx) => {
                const swatch = getMaterialColorSwatch(item.material);
                const percentOfTotal = analytics.totalStudioValue > 0 ? (item.value / analytics.totalStudioValue) * 100 : 0;

                return (
                  <div
                    key={item.material.id}
                    className="p-3 rounded-xl border border-stone-200 bg-stone-50/60 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-5 h-5 rounded-full bg-stone-200 text-stone-700 text-[10px] font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      {swatch && (
                        <div 
                          className="w-4 h-4 rounded-full shrink-0 border"
                          style={{ backgroundColor: swatch.hex }}
                          title={swatch.name}
                        />
                      )}
                      <div className="min-w-0">
                        <span className="font-semibold text-xs text-stone-900 truncate block">
                          {item.material.name}
                        </span>
                        <span className="text-[10px] text-stone-500">
                          {item.stock} {item.material.unit} @ ${item.material.unitCost.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-bold text-xs text-stone-900 font-mono">
                        ${item.value.toFixed(2)}
                      </div>
                      <div className="text-[10px] text-stone-400">
                        {percentOfTotal.toFixed(1)}%
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-stone-50 border-t border-stone-200 flex items-center justify-between text-xs">
          <span className="text-stone-500">
            Valuation reflects purchase unit cost &times; current inventory counts.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            Close Analytics
          </button>
        </div>
      </div>
    </div>
  );
}
