import React, { useMemo, useState } from 'react';
import { ShoppingCart, CheckCircle2, ExternalLink, Check, Link as LinkIcon, Sparkles, Scale, Layers, Plus, Package, ChevronDown, ChevronUp } from 'lucide-react';
import { Order, Material, Recipe } from '../types';
import { findMaterial } from '../store';
import { getMaterialColorSwatch } from '../utils/colorSwatchHelper';

interface ShoppingListProps {
  orders: Order[];
  materials: Material[];
  recipes: Recipe[];
  updateMaterial: (id: string, updates: Partial<Material>) => void;
}

export function ShoppingList({ orders, materials, recipes, updateMaterial }: ShoppingListProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [editingLinkFor, setEditingLinkFor] = useState<string | null>(null);
  const [tempLink, setTempLink] = useState('');
  
  // Quick Restock State
  const [restockVals, setRestockVals] = useState<Record<string, string>>({});
  
  const handleRestock = (material: Material, amountStr: string | undefined, defaultAmount: number) => {
    const amount = amountStr !== undefined ? parseFloat(amountStr) : defaultAmount;
    if (isNaN(amount) || amount <= 0) return;
    
    updateMaterial(material.id, { stock: (material.stock || 0) + amount });
    
    setRestockVals(prev => {
      const next = { ...prev };
      delete next[material.id];
      return next;
    });
  };

  // Find the two Leopard materials
  const leopard800Single = useMemo(() => {
    return materials.find(m => 
      m.id === 'm1787632426572_0m5m' || 
      (m.name && m.name.toLowerCase().includes('leopard') && (m.name.includes('1-Pack') || m.unit.includes('800g') || !m.name.includes('2-Pack')))
    ) || materials.find(m => m.name && m.name.toLowerCase().includes('leopard'));
  }, [materials]);

  const leopard400Double = useMemo(() => {
    return materials.find(m => 
      m.id === 'm1787696519945' || 
      (m.name && m.name.toLowerCase().includes('leopard') && (m.name.includes('2-Pack') || m.name.includes('400g')))
    );
  }, [materials]);

  // Calculate what needs to be bought
  const shoppingData = useMemo(() => {
    const requiredMap = new Map<string, number>();
    const activeOrders = orders.filter(o => o.status === 'Crocheting' || o.status === 'Placed' || (o.status as any) === 'In Progress');
    
    let totalLeopardGramsNeeded = 0;
    const leopardOrdersBreakdown: { orderId: string; bagName: string; grams: number }[] = [];

    activeOrders.forEach(order => {
      const recipe = recipes.find(r => r.id === order.recipeId);
      let matsToUse = order.actualMaterials;
      if (!matsToUse || matsToUse.length === 0) {
        matsToUse = recipe?.materials || [];
      }
      
      const recipeNameLower = (recipe?.name || '').toLowerCase();
      const orderYarnNameLower = (order.yarnColorName || '').toLowerCase();
      
      matsToUse.forEach(rm => {
        if (!rm.materialId) return;
        const mat = findMaterial(materials, rm.materialId);
        if (!mat) return;
        const matNameLower = (mat.name || '').toLowerCase();
        const isLeopard = matNameLower.includes('leopard') || matNameLower.includes('lepard') || orderYarnNameLower.includes('leopard') || orderYarnNameLower.includes('lepard');
        const isYarn = mat.category === 'Yarn' || mat.unit === 'skeins' || matNameLower.includes('yarn') || matNameLower.includes('moosake') || matNameLower.includes('mooaske');

        if (isYarn) {
          let gramsPerSkein = mat.gramsPerUnit || 400;
          if (!mat.gramsPerUnit) {
            if (matNameLower.includes('moosake') || matNameLower.includes('mooaske') || matNameLower.includes('200g')) {
              gramsPerSkein = 200;
            } else if (matNameLower.includes('burgundy') || matNameLower.includes('burgandy') || matNameLower.includes('400g')) {
              gramsPerSkein = 400;
            }
          }
          
          let grams = (rm.quantity || 1) * gramsPerSkein;

          if (isLeopard) {
            totalLeopardGramsNeeded += grams;
            leopardOrdersBreakdown.push({
              orderId: order.id,
              bagName: recipe?.name || 'Handcrafted Bag',
              grams
            });
          } else {
            const skeinsNeeded = rm.quantity || 1;
            const currentReq = requiredMap.get(rm.materialId) || 0;
            requiredMap.set(rm.materialId, currentReq + skeinsNeeded);
          }
        } else {
          // Non-yarn material
          const currentReq = requiredMap.get(rm.materialId) || 0;
          requiredMap.set(rm.materialId, currentReq + (rm.quantity || 1));
        }
      });
    });

    // 1. Calculate Leopard Stock and Deficit
    const stock800SinglePacks = leopard800Single?.stock || 0;
    const stock400DoublePacks = leopard400Double?.stock || 0;
    const totalLeopardGramsInStock = (stock800SinglePacks * 800) + (stock400DoublePacks * 800);
    const leopardDeficitGrams = Math.max(0, totalLeopardGramsNeeded - totalLeopardGramsInStock);
    const leopardPacksToBuy = leopardDeficitGrams > 0 ? Math.ceil(leopardDeficitGrams / 800) : 0;
    const leopardCostEstimate = leopardPacksToBuy * 20.00; // $20.00 for either 800g 1-pack or 2-pack

    // 2. Regular non-leopard materials
    const toBuy: { 
      material: Material; 
      needed: number; 
      stock: number; 
      deficit: number; 
      costEstimate: number;
      packsNeeded?: number;
      packUnits?: number;
      packageTypeLabel?: string;
    }[] = [];
    let totalEstimatedCost = leopardDeficitGrams > 0 ? leopardCostEstimate : 0;

    requiredMap.forEach((requiredQty, matId) => {
      const mat = findMaterial(materials, matId);
      if (!mat) return;
      
      const currentStock = mat.stock || 0;
      const deficit = requiredQty - currentStock;
      
      if (deficit > 0) {
        const pkgQty = mat.packageQuantity && mat.packageQuantity > 1 ? mat.packageQuantity : 1;
        const isPack = pkgQty > 1;
        const packsNeeded = isPack ? Math.ceil(deficit / pkgQty) : 1;
        const packUnits = isPack ? packsNeeded * pkgQty : deficit;
        const packPrice = mat.packagePrice !== undefined && mat.packagePrice > 0 
          ? mat.packagePrice 
          : (mat.unitCost * pkgQty);
        
        const costEstimate = isPack 
          ? packsNeeded * packPrice 
          : deficit * (mat.unitCost || 0);

        const typeLabel = mat.purchasePackageType === 'pair' 
          ? (packsNeeded === 1 ? 'Pair' : 'Pairs')
          : (mat.purchasePackageType === 'box' 
              ? (packsNeeded === 1 ? 'Box' : 'Boxes') 
              : (packsNeeded === 1 ? 'Pack' : 'Packs'));

        toBuy.push({
          material: mat,
          needed: requiredQty,
          stock: currentStock,
          deficit: Number(deficit.toFixed(2)),
          costEstimate,
          packsNeeded: isPack ? packsNeeded : undefined,
          packUnits: isPack ? packUnits : undefined,
          packageTypeLabel: isPack ? typeLabel : undefined,
        });
        totalEstimatedCost += costEstimate;
      }
    });

    toBuy.sort((a, b) => {
      if (a.material.category !== b.material.category) {
        return (a.material.category || '').localeCompare(b.material.category || '');
      }
      return b.deficit - a.deficit;
    });

    return {
      toBuy,
      totalEstimatedCost,
      activeOrderCount: activeOrders.length,
      leopardData: {
        totalGramsNeeded: totalLeopardGramsNeeded,
        totalGramsInStock: totalLeopardGramsInStock,
        deficitGrams: leopardDeficitGrams,
        packsToBuy: leopardPacksToBuy,
        costEstimate: leopardCostEstimate,
        stock800SinglePacks,
        stock400DoublePacks,
        breakdown: leopardOrdersBreakdown
      }
    };
  }, [orders, materials, recipes, leopard800Single, leopard400Double]);

  const handleSaveLink = (materialId: string) => {
    updateMaterial(materialId, { link: tempLink.trim() || undefined });
    setEditingLinkFor(null);
    setTempLink('');
  };

  const handleMarkAsBought = (item: any) => {
    const qtyToAdd = item.packUnits && item.packUnits > 0 ? item.packUnits : item.deficit;
    updateMaterial(item.material.id, { 
      stock: (item.material.stock || 0) + qtyToAdd 
    });
  };

  const handleMarkBoughtLeopard = (option: '1-pack' | '2-pack') => {
    const packsToAdd = shoppingData.leopardData.packsToBuy || 1;
    if (option === '1-pack' && leopard800Single) {
      updateMaterial(leopard800Single.id, {
        stock: (leopard800Single.stock || 0) + packsToAdd
      });
    } else if (option === '2-pack' && leopard400Double) {
      updateMaterial(leopard400Double.id, {
        stock: (leopard400Double.stock || 0) + packsToAdd
      });
    }
  };

  const hasLeopardDeficit = shoppingData.leopardData.deficitGrams > 0;
  const isEverythingStocked = !hasLeopardDeficit && shoppingData.toBuy.length === 0;

  return (
    <div className="bg-white rounded-xl shadow-xs border border-stone-200 overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-stone-200 bg-stone-50 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="p-2 bg-rose-100 text-rose-700 rounded-lg shrink-0">
            <ShoppingCart size={18} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-stone-800 text-base sm:text-lg truncate">Shopping List &amp; Purchasing</h2>
              {isEverythingStocked ? (
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                  ✓ Fully Stocked
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                  {shoppingData.toBuy.length + (hasLeopardDeficit ? 1 : 0)} needed
                </span>
              )}
            </div>
            <p className="text-[11px] sm:text-xs text-stone-500 font-medium truncate">
              {isEverythingStocked ? 'All active order materials in stock' : `Materials needed for ${shoppingData.activeOrderCount} pending orders`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsCollapsed(prev => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-stone-200 text-stone-700 hover:bg-stone-100 shadow-2xs transition-colors cursor-pointer shrink-0"
          title={isCollapsed ? "Expand shopping list" : "Collapse shopping list"}
        >
          <span>{isCollapsed ? 'Show List' : 'Collapse'}</span>
          {isCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
        </button>
      </div>

      {!isCollapsed && (
        <div className="p-0">
          {isEverythingStocked ? (
            <div className="p-8 text-center flex flex-col items-center">
              <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-3">
                <CheckCircle2 size={24} />
              </div>
              <h3 className="font-semibold text-stone-800 mb-1">Fully Stocked!</h3>
              <p className="text-sm text-stone-500 max-w-sm">
                You have enough Leopard yarn ({shoppingData.leopardData.totalGramsInStock}g in stock) and hardware to fulfill all your active orders.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-stone-100">
              {/* LEOPARD YARN DUAL PURCHASE CARD */}
              {hasLeopardDeficit && (
                <div className="p-5 bg-purple-50/40 border-b border-purple-100/80">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4">
                    <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xl">🐆</span>
                      <h3 className="text-base font-bold text-stone-900">
                        Leopard Print Yarn (Gram-Based Inventory Tracking)
                      </h3>
                      <span className="text-[11px] font-bold bg-purple-100 text-purple-800 px-2.5 py-0.5 rounded-full border border-purple-200">
                        Total Grams Pooled
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-stone-600">
                      <span>Total Needed: <strong className="text-stone-900 font-bold">{shoppingData.leopardData.totalGramsNeeded}g</strong></span>
                      <span className="w-1 h-1 rounded-full bg-stone-300" />
                      <span>Total In Studio: <strong className="text-stone-900 font-bold">{shoppingData.leopardData.totalGramsInStock}g</strong></span>
                      <span className="text-[11px] text-stone-400">({shoppingData.leopardData.stock800SinglePacks} x 800g pack + {shoppingData.leopardData.stock400DoublePacks} x 2-pack)</span>
                      <span className="w-1 h-1 rounded-full bg-stone-300" />
                      <span className="text-rose-600 font-bold flex items-center gap-1">
                        Short: {shoppingData.leopardData.deficitGrams}g ({shoppingData.leopardData.packsToBuy} pack{shoppingData.leopardData.packsToBuy > 1 ? 's' : ''} needed)
                      </span>
                    </div>
                  </div>

                  <div className="text-left lg:text-right">
                    <div className="text-[10px] text-stone-400 font-semibold uppercase tracking-wider">Estimated Cost</div>
                    <div className="text-lg font-bold text-stone-900">
                      ${shoppingData.leopardData.costEstimate.toFixed(2)}
                    </div>
                    <div className="text-[10px] text-stone-500">($20.00 per 800g option)</div>
                  </div>
                </div>

                {/* DUAL PURCHASE OPTIONS GRID */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
                  {/* OPTION 1: 800g 1-PACK */}
                  <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-2xs hover:border-purple-300 transition-all flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-bold text-purple-900 uppercase tracking-wider bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                          Option A: 800g 1-Pack
                        </span>
                        <span className="font-bold text-stone-900 text-sm">$20.00 / pack</span>
                      </div>
                      <h4 className="font-semibold text-stone-900 text-sm">
                        Single 800g Giant Skein Pack
                      </h4>
                      <p className="text-xs text-stone-500 mt-0.5">
                        1 large 800-gram continuous skein ($0.025 / gram)
                      </p>
                      
                      <div className="mt-2.5 text-xs text-stone-600 bg-stone-50 p-2 rounded-lg border border-stone-100 flex items-center justify-between">
                        <span>Quantity to Buy:</span>
                        <strong className="text-stone-900">{shoppingData.leopardData.packsToBuy} Pack ({shoppingData.leopardData.packsToBuy * 800}g)</strong>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
                      {leopard800Single?.link ? (
                        <a
                          href={leopard800Single.link}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 bg-amber-100 hover:bg-amber-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          <ExternalLink size={12} />
                          Buy on Amazon
                        </a>
                      ) : (
                        <a
                          href="https://www.amazon.com/Crochet-Knitting-Crocheting-Coaster-Polyeste/dp/B0FD7H49TG/"
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 bg-amber-100 hover:bg-amber-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          <ExternalLink size={12} />
                          Amazon (800g)
                        </a>
                      )}

                      <button
                        onClick={() => handleMarkBoughtLeopard('1-pack')}
                        className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer active:scale-95"
                        title="Mark this option bought and add to 800g 1-pack inventory"
                      >
                        <Check size={13} />
                        <span>Mark Bought (+{shoppingData.leopardData.packsToBuy} 1-Pk)</span>
                      </button>
                    </div>
                  </div>

                  {/* OPTION 2: 400g 2-PACK */}
                  <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-2xs hover:border-purple-300 transition-all flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-bold text-indigo-900 uppercase tracking-wider bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                          Option B: 400g 2-Pack
                        </span>
                        <span className="font-bold text-stone-900 text-sm">$20.00 / 2-pack</span>
                      </div>
                      <h4 className="font-semibold text-stone-900 text-sm">
                        2-Pack (Two 400g Skeins = 800g Total)
                      </h4>
                      <p className="text-xs text-stone-500 mt-0.5">
                        Two 400-gram skeins ($10.00 / skein = $0.025 / gram)
                      </p>
                      
                      <div className="mt-2.5 text-xs text-stone-600 bg-stone-50 p-2 rounded-lg border border-stone-100 flex items-center justify-between">
                        <span>Quantity to Buy:</span>
                        <strong className="text-stone-900">{shoppingData.leopardData.packsToBuy} 2-Pack ({shoppingData.leopardData.packsToBuy * 2} skeins / {shoppingData.leopardData.packsToBuy * 800}g)</strong>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
                      {leopard400Double?.link ? (
                        <a
                          href={leopard400Double.link}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 bg-amber-100 hover:bg-amber-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          <ExternalLink size={12} />
                          Buy on Amazon
                        </a>
                      ) : (
                        <a
                          href="https://www.amazon.com/dp/B0GWGZ4M39"
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 bg-amber-100 hover:bg-amber-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          <ExternalLink size={12} />
                          Amazon (2-Pack)
                        </a>
                      )}

                      <button
                        onClick={() => handleMarkBoughtLeopard('2-pack')}
                        className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer active:scale-95"
                        title="Mark this option bought and add to 400g 2-pack inventory"
                      >
                        <Check size={13} />
                        <span>Mark Bought (+{shoppingData.leopardData.packsToBuy} 2-Pk)</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* OTHER NON-LEOPARD MATERIALS */}
            {shoppingData.toBuy.map((item, idx) => {
              const showCategory = idx === 0 || item.material.category !== shoppingData.toBuy[idx - 1].material.category;
              const isEditingLink = editingLinkFor === item.material.id;
              
              return (
                <div key={item.material.id}>
                  {showCategory && (
                    <div className="px-5 py-2 bg-stone-50/80 border-b border-stone-100 text-[10px] font-bold text-stone-500 uppercase tracking-wider">
                      {item.material.category || 'Other'}
                    </div>
                  )}
                  <div className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-stone-50/50 transition-colors group">
                    <div className="flex-1 flex items-start gap-3">
                      {(() => {
                        const swatch = getMaterialColorSwatch(item.material);
                        if (swatch) {
                          return (
                            <div 
                              className="w-7 h-7 rounded-lg border border-stone-200/90 shrink-0 mt-0.5 shadow-2xs"
                              style={{ backgroundColor: swatch.hex }}
                              title={`Color: ${swatch.name} (${swatch.hex})`}
                            />
                          );
                        }
                        return (
                          <div className="w-7 h-7 rounded-lg bg-stone-100 border border-stone-200 shrink-0 mt-0.5 flex items-center justify-center text-stone-400">
                            <Package size={14} />
                          </div>
                        );
                      })()}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-semibold text-stone-900 text-base">{item.material.name}</h4>
                        
                        {item.material.link ? (
                          <a 
                            href={item.material.link} 
                            target="_blank" 
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full hover:bg-amber-200 font-bold transition-colors"
                          >
                            <ExternalLink size={10} />
                            Amazon
                          </a>
                        ) : (
                          <a 
                            href={`https://www.amazon.com/s?k=${encodeURIComponent(item.material.name)}`} 
                            target="_blank" 
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] bg-stone-100 text-stone-600 px-2 py-0.5 rounded-full hover:bg-stone-200 font-semibold transition-colors"
                          >
                            <ExternalLink size={10} />
                            Search Amazon
                          </a>
                        )}

                        <button 
                          onClick={() => {
                            setEditingLinkFor(item.material.id);
                            setTempLink(item.material.link || '');
                          }}
                          className="text-[10px] text-stone-400 hover:text-blue-600 underline underline-offset-2 flex items-center gap-1 ml-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <LinkIcon size={10} />
                          {item.material.link ? 'Edit Link' : 'Add Link'}
                        </button>
                      </div>

                      {isEditingLink && (
                        <div className="mt-2 flex items-center gap-2 bg-white p-2 border border-blue-200 rounded-lg shadow-2xs">
                          <input 
                            type="url"
                            autoFocus
                            placeholder="Paste Amazon product URL here..."
                            value={tempLink}
                            onChange={e => setTempLink(e.target.value)}
                            className="flex-1 text-xs border border-stone-200 rounded-md px-2 py-1.5 focus:border-blue-400 outline-none"
                          />
                          <button 
                            onClick={() => handleSaveLink(item.material.id)}
                            className="text-xs bg-blue-600 text-white px-3 py-1.5 rounded-md font-semibold hover:bg-blue-700"
                          >
                            Save
                          </button>
                          <button 
                            onClick={() => setEditingLinkFor(null)}
                            className="text-xs text-stone-500 hover:text-stone-700 px-2"
                          >
                            Cancel
                          </button>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-stone-500">
                        <span>Need: <strong className="text-stone-800">{item.needed}</strong> {item.material.unit}</span>
                        <span className="w-1 h-1 rounded-full bg-stone-300" />
                        <span>Have: <strong className="text-stone-800">{item.stock}</strong></span>
                        <span className="w-1 h-1 rounded-full bg-stone-300" />
                        <span className="text-rose-600 font-semibold flex items-center gap-1">Short: {item.deficit} {item.material.unit}</span>

                        {item.packsNeeded && item.packUnits && (
                          <>
                            <span className="w-1 h-1 rounded-full bg-stone-300" />
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-200 px-2 py-0.5 rounded-md">
                              📦 Buy {item.packsNeeded} {item.packageTypeLabel} ({item.packUnits} {item.material.unit})
                            </span>
                          </>
                        )}
                      </div>

                      {/* Quick Restock UI */}
                      <div className="mt-3 inline-flex items-center gap-2 p-1 bg-white border border-stone-200 rounded-lg shadow-2xs">
                        <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider px-1">Quick Restock:</span>
                        <div className="flex items-center gap-1">
                          <button 
                            onClick={() => handleRestock(item.material, '1', 1)}
                            className="h-7 px-2.5 bg-emerald-600/10 hover:bg-emerald-600 hover:text-white text-emerald-700 text-xs font-bold rounded-md transition-colors flex items-center gap-1 cursor-pointer border border-emerald-200"
                            title="Restock 1 Pack/Unit"
                          >
                            +1
                          </button>
                          <button 
                            onClick={() => handleRestock(item.material, '2', 2)}
                            className="h-7 px-2.5 bg-emerald-600/10 hover:bg-emerald-600 hover:text-white text-emerald-700 text-xs font-bold rounded-md transition-colors flex items-center gap-1 cursor-pointer border border-emerald-200"
                            title="Restock 2 Packs/Units"
                          >
                            +2
                          </button>
                          <button 
                            onClick={() => handleRestock(item.material, '4', 4)}
                            className="h-7 px-2.5 bg-emerald-600/10 hover:bg-emerald-600 hover:text-white text-emerald-700 text-xs font-bold rounded-md transition-colors flex items-center gap-1 cursor-pointer border border-emerald-200"
                            title="Restock 4 Packs/Units"
                          >
                            +4
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                    
                    <div className="flex items-center gap-4 sm:ml-auto">
                      <div className="text-right">
                        <div className="text-[10px] text-stone-400 font-semibold uppercase tracking-wider mb-0.5">Est. Cost</div>
                        <div className="text-sm font-bold text-stone-800">
                          ${item.costEstimate.toFixed(2)}
                        </div>
                        {item.packsNeeded && item.material.packagePrice && (
                          <div className="text-[10px] text-stone-400">
                            (${item.material.packagePrice.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 4})}/{item.material.purchasePackageType || 'pk'})
                          </div>
                        )}
                      </div>
                      <button 
                        onClick={() => handleMarkAsBought(item)}
                        className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer active:scale-95 whitespace-nowrap"
                        title={item.packUnits ? `Add ${item.packUnits} ${item.material.unit} (${item.packsNeeded} ${item.packageTypeLabel}) directly to inventory stock` : `Add ${item.deficit} ${item.material.unit} to inventory stock`}
                      >
                        <Check size={14} />
                        <span>Mark Bought {item.packUnits && item.packUnits > item.deficit ? `(+${item.packUnits})` : ''}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
            
            <div className="p-4 sm:p-5 bg-stone-50 border-t border-stone-200 flex justify-between items-center">
              <span className="font-semibold text-stone-600 text-sm">Total Estimated Shopping Cost</span>
              <span className="font-bold text-stone-900 text-xl">${shoppingData.totalEstimatedCost.toFixed(2)}</span>
            </div>
          </div>
        )}
        </div>
      )}
    </div>
  );
}
