import React, { useState, useMemo, useEffect } from 'react';
import { useAppContext, findMaterial, getCommittedStockMap } from '../store';
import { AlertTriangle, CheckCircle2, TrendingUp, DollarSign, Package, ShoppingBag, Download, Check, RotateCcw, Cloud, CloudUpload, RefreshCw } from 'lucide-react';
import { ShoppingList } from './ShoppingList';
import { MilestoneOrdersTracker } from './MilestoneOrdersTracker';
import { getReadyMadeBagRetailPrice, calculateReadyMadeBagCogs, getReadyMadeBagFinancials } from '../utils/pricing';

export function Dashboard() {
  const { 
    materials, recipes, orders, 
    exportBackup, lastBackupTime, openRestoreModal, 
    pushAllToCloud, gasUrl, isLoadingCloud, forceSync, updateMaterial,
    saveAllToFirebase, loadAllFromFirebase, isSyncingFirebase, firebaseSyncMessage
  } = useAppContext();
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  useEffect(() => {
    if (syncMessage) {
      const timer = setTimeout(() => setSyncMessage(null), 8000);
      return () => clearTimeout(timer);
    }
  }, [syncMessage]);

  useEffect(() => {
    if (firebaseSyncMessage) {
      setSyncMessage(firebaseSyncMessage);
    }
  }, [firebaseSyncMessage]);
  
  // Compute committed stock
  const committedStockMap = useMemo(() => getCommittedStockMap(orders, recipes, materials), [orders, recipes, materials]);
  const [backupSaved, setBackupSaved] = useState(false);

  const handleBackupClick = () => {
    exportBackup();
    setBackupSaved(true);
    setTimeout(() => setBackupSaved(false), 2500);
  };

  // Sort orders: Crocheting on top, Placed next (oldest first), Complete at bottom
  const sortedOrders = useMemo(() => {
    return [...orders].sort((a, b) => {
      const statusWeight: Record<string, number> = {
        'Crocheting': 1,
        'In Progress': 1,
        'Placed': 2,
        
        'Unpaid & Complete': 3,
        'Paid & Complete': 4
      };
      const aWeight = statusWeight[a.status] || 99;
      const bWeight = statusWeight[b.status] || 99;
      if (aWeight !== bWeight) {
        return aWeight - bWeight;
      }
      
      const aTime = new Date(a.date).getTime() || 0;
      const bTime = new Date(b.date).getTime() || 0;
      return aTime - bTime; // Oldest first
    });
  }, [orders]);

  // 1. Total Actual Revenue (Completed orders * Retail Price)
  const completedOrders = orders.filter(o => o.status === 'Paid & Complete' || o.status === 'Unpaid & Complete');
  const actualRevenue = completedOrders.filter(o => o.status !== 'Unpaid & Complete').reduce((sum, order) => {
    const recipe = recipes.find(r => r.id === order.recipeId);
    let defaultPrice = 0;
    if (recipe) {
      defaultPrice = typeof recipe.retailPrice === 'number' ? recipe.retailPrice : (parseFloat(String(recipe.retailPrice)) || 0);
    } else {
      const material = materials.find(m => m.id === order.recipeId);
      if (material) defaultPrice = getReadyMadeBagRetailPrice(material, recipes);
    }
    const price = typeof order.customPrice === 'number' ? order.customPrice : defaultPrice;
    return sum + price;
  }, 0);

  // 2. Total COGS for completed orders
  const actualCogs = completedOrders.reduce((sum, order) => {
    const recipe = recipes.find(r => r.id === order.recipeId);
    const material = materials.find(m => m.id === order.recipeId);
    if (!recipe && !material) return sum;

    if (material && (material.category === 'Ready-Made Bags' || material.unit === 'bags')) {
      const bagCogs = (typeof material.unitCost === 'number' && material.unitCost > 0)
        ? material.unitCost
        : calculateReadyMadeBagCogs(material, recipes, materials);
      return sum + bagCogs;
    }

    const materialsUsed = Array.isArray(order.actualMaterials) && order.actualMaterials.length > 0
      ? order.actualMaterials
      : (Array.isArray(recipe?.materials) ? recipe!.materials : []);
    const cogs = materialsUsed.reduce((cogsSum, rm) => {
      const mat = findMaterial(materials, rm.materialId);
      return cogsSum + (mat?.unitCost || 0) * (rm.quantity || 0);
    }, 0);
    return sum + cogs;
  }, 0);

  // 3. Net Profit
  const netProfit = actualRevenue - actualCogs;

  // 4. Total Potential Revenue (Based on existing inventory makeable capacity + ready-made bags)
  const recipeRevenue = recipes.reduce((sum, recipe) => {
    let maxMakeable = Infinity;
    const mats = Array.isArray(recipe.materials) ? recipe.materials : [];
    mats.forEach(rm => {
      const material = findMaterial(materials, rm.materialId);
      if (material && rm.quantity > 0) {
        const makeable = Math.floor((material.stock || 0) / rm.quantity);
        if (makeable < maxMakeable) maxMakeable = makeable;
      } else {
        maxMakeable = 0;
      }
    });
    if (maxMakeable === Infinity) maxMakeable = 0;
    const price = typeof recipe.retailPrice === 'number' ? recipe.retailPrice : (parseFloat(String(recipe.retailPrice)) || 0);
    return sum + (maxMakeable * price);
  }, 0);

  const readyMadeRevenue = materials
    .filter(m => m.category === 'Ready-Made Bags' || m.unit === 'bags')
    .reduce((sum, bag) => {
      return sum + ((bag.stock || 0) * getReadyMadeBagRetailPrice(bag, recipes));
    }, 0);

  const potentialRevenue = recipeRevenue + readyMadeRevenue;

  // New Requested Metrics
  const totalOrders = orders.length;
  const ordersPlaced = orders.filter(o => o.status === 'Placed').length;
  const ordersStarted = orders.filter(o => o.status === 'Crocheting' || o.status === 'In Progress').length;
  const ordersCompleteAndPaid = orders.filter(o => o.status === 'Paid & Complete').length;

  // Popular Bag
  const recipeCounts = orders.reduce((acc, order) => {
    if (order.recipeId) {
      acc[order.recipeId] = (acc[order.recipeId] || 0) + 1;
    }
    return acc;
  }, {} as Record<string, number>);
  const popularBagId = Object.keys(recipeCounts).reduce((a, b) => recipeCounts[a] > recipeCounts[b] ? a : b, '');
  const popularBagName = recipes.find(r => r.id === popularBagId)?.name || materials.find(m => m.id === popularBagId)?.name || 'N/A';

  // Popular Color
  const colorCounts = orders.reduce((acc, order) => {
    if (order.yarnColorName) {
      acc[order.yarnColorName] = (acc[order.yarnColorName] || 0) + 1;
    }
    return acc;
  }, {} as Record<string, number>);
  const popularColor = Object.keys(colorCounts).length > 0 ? Object.keys(colorCounts).reduce((a, b) => colorCounts[a] > colorCounts[b] ? a : b) : 'N/A';

  const lowStockItems = materials
    .filter(m => {
      const onOrder = committedStockMap.get(m.id) || 0;
      return onOrder > 0 && m.stock < onOrder;
    })
    .sort((a, b) => (a.category || '').localeCompare(b.category || '') || a.name.localeCompare(b.name));

  const totalYarnSkeins = materials
    .filter(m => m.category === 'Yarn' || m.unit === 'skeins')
    .reduce((sum, m) => sum + m.stock, 0);

  return (
    <div className="p-8 max-w-7xl mx-auto w-full">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h2 className="text-3xl font-serif text-stone-800">Financial & Production Overview</h2>
          <p className="text-stone-500 mt-1">Real-time performance metrics and inventory tracking.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {totalYarnSkeins > 0 && (
            <div className="inline-flex items-center gap-2 bg-purple-50 border border-purple-200 text-purple-900 px-4 py-2 rounded-xl text-sm font-medium">
              <span>🧶</span>
              <span>Active Yarn Inventory: <strong>{totalYarnSkeins.toFixed(1)} skeins</strong></span>
            </div>
          )}
          
          {gasUrl && (
            <button
              onClick={async () => {
                const res = await forceSync();
                if (res && res.success) {
                  setSyncMessage(res.message);
                }
              }}
              disabled={isLoadingCloud}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-stone-700 transition-all duration-200 cursor-pointer shadow-xs border border-stone-200 ${isLoadingCloud ? 'bg-stone-100 cursor-not-allowed' : 'bg-white hover:bg-stone-50'}`}
              title="Pull latest data directly from Google Sheets"
            >
              <RotateCcw size={16} className={isLoadingCloud ? "animate-spin" : ""} />
              <span>{isLoadingCloud ? 'Syncing...' : 'Pull from Sheets'}</span>
            </button>
          )}
          
          <button
            onClick={async () => {
              const res = await saveAllToFirebase();
              if (res && res.message) {
                setSyncMessage(res.message);
              }
            }}
            disabled={isSyncingFirebase}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-white transition-all duration-200 cursor-pointer shadow-xs ${
              isSyncingFirebase ? 'bg-amber-400 cursor-not-allowed' : 'bg-amber-600 hover:bg-amber-700 active:bg-amber-800'
            }`}
            title="Save everything (materials, recipes, orders, VIP subscribers, social feed, settings) to Firebase Cloud"
          >
            <CloudUpload size={16} className={isSyncingFirebase ? "animate-bounce" : ""} />
            <span>{isSyncingFirebase ? 'Saving to Firebase...' : 'Save to Firebase'}</span>
          </button>

          <button
            onClick={handleBackupClick}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 cursor-pointer shadow-xs ${
              backupSaved 
                ? 'bg-emerald-600 text-white shadow-sm' 
                : 'bg-white hover:bg-stone-50 text-stone-800 border border-stone-200 hover:border-stone-300'
            }`}
            title="Download a JSON backup file"
          >
            {backupSaved ? (
              <>
                <Check size={16} className="stroke-[2.5]" />
                <span>Backup Saved!</span>
              </>
            ) : (
              <>
                <Download size={16} />
                <span>Save Backup</span>
              </>
            )}
          </button>

          <button
            onClick={openRestoreModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-stone-900 hover:bg-stone-800 text-white transition-all duration-200 cursor-pointer shadow-xs"
            title="Restore materials, recipes, and orders from a backup JSON or snapshot"
          >
            <RotateCcw size={16} />
            <span>Restore</span>
          </button>
          {gasUrl && (
            <button
              onClick={async () => {
                setSyncMessage(null);
                const res = await pushAllToCloud();
                if (res && res.message) {
                  setSyncMessage(res.message);
                }
              }}
              disabled={isLoadingCloud}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-white transition-all duration-200 cursor-pointer shadow-xs ${isLoadingCloud ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'}`}
              title="Push all local data back to Google Sheets (Safe Sync)"
            >
              <Download size={16} className={isLoadingCloud ? "animate-bounce" : "rotate-180"} />
              <span>{isLoadingCloud ? 'Syncing...' : 'Push to Sheets'}</span>
            </button>
          )}
        </div>
      </div>
      
      
      {syncMessage && (
        <div className="mb-6 p-4 rounded-xl bg-green-50 border border-green-200 text-green-800 flex items-start gap-3 shadow-sm animate-in fade-in slide-in-from-top-4">
          <div className="mt-0.5"><Download size={18} className="text-green-600" /></div>
          <div className="flex-1 whitespace-pre-wrap text-sm font-medium">{syncMessage}</div>
          <button onClick={() => setSyncMessage(null)} className="text-green-600 hover:text-green-800 font-bold px-2">&times;</button>
        </div>
      )}
      {/* Metrics Row 1: Finances */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
        <StatCard 
          title="Actual Revenue" 
          value={`$${actualRevenue.toFixed(2)}`} 
          subtitle="From completed orders" 
          icon={<DollarSign className="text-green-600" size={20} />} 
        />
        <StatCard 
          title="Total COGS" 
          value={`$${actualCogs.toFixed(2)}`} 
          subtitle="Cost of goods sold" 
          icon={<Package className="text-amber-600" size={20} />} 
        />
        <StatCard 
          title="Net Profit" 
          value={`$${netProfit.toFixed(2)}`} 
          subtitle="Revenue minus COGS" 
          icon={<TrendingUp className="text-blue-600" size={20} />} 
        />
        <StatCard 
          title="Potential Revenue" 
          value={`$${potentialRevenue.toFixed(2)}`} 
          subtitle="Based on current stock" 
          icon={<ShoppingBag className="text-purple-600" size={20} />} 
        />
      </div>

      {/* Metrics Row 2: Production */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6 mb-8">
        <StatCard 
          title="Total Orders" 
          value={totalOrders.toString()} 
          subtitle="Orders to date" 
        />
        <StatCard 
          title="Started & In Progress" 
          value={ordersStarted.toString()} 
          subtitle="Currently Crocheting" 
        />
        <StatCard 
          title="Complete & Paid" 
          value={ordersCompleteAndPaid.toString()} 
          subtitle="Finished Bags" 
        />
        <StatCard 
          title="#1 Popular Bag" 
          value={popularBagName || 'N/A'} 
          subtitle="Most Requested" 
        />
        <StatCard 
          title="Top Color" 
          value={popularColor || 'N/A'} 
          subtitle="Most Requested" 
        />
      </div>

      {/* Studio Milestone Orders Tracker */}
      <div className="mb-8">
        <MilestoneOrdersTracker 
          orders={orders} 
          recipes={recipes} 
          materials={materials} 
        />
      </div>

      {/* Ready-Made Bags Inventory At-a-Glance */}
      {(() => {
        const readyMadeBags = materials.filter(m => m.category === 'Ready-Made Bags' || m.unit === 'bags');
        const inStockBags = readyMadeBags.filter(b => (b.stock || 0) > 0);
        const totalReadyStock = readyMadeBags.reduce((sum, b) => sum + (b.stock || 0), 0);

        return (
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-stone-200 shadow-2xs mb-8 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">
                  <ShoppingBag size={18} />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-serif font-bold text-stone-900">
                    Ready-Made Bags In Stock ({totalReadyStock} units)
                  </h3>
                  <p className="text-xs text-stone-500">
                    {inStockBags.length} style(s) available for immediate customer purchase
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  ${readyMadeRevenue.toFixed(2)} Ready Value
                </span>
              </div>
            </div>

            {inStockBags.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {inStockBags.map(bag => {
                  const retailPrice = bag?.retailSurcharge || (bag?.unitCost || 0);
                  return (
                    <div 
                      key={bag.id}
                      className="p-3 bg-stone-50 rounded-xl border border-stone-200/80 flex flex-col justify-between min-w-0"
                    >
                      <div className="min-w-0 mb-2">
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 shrink-0">
                            {bag.stock} left
                          </span>
                          <span className="text-xs font-bold text-stone-900 font-mono">
                            ${retailPrice.toFixed(2)}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-stone-900 truncate" title={bag.name}>
                          {bag.name}
                        </p>
                      </div>
                      <p className="text-[10px] text-stone-400 truncate">
                        Ready to ship
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-5 bg-stone-50 rounded-xl border border-dashed border-stone-200 text-stone-500">
                <p className="text-xs font-medium">No finished bags currently in stock.</p>
                <p className="text-[11px] text-stone-400 mt-0.5">Use the "Ready-Made Bags" tab to add crafted inventory.</p>
              </div>
            )}
          </div>
        );
      })()}

      <div className="mb-8">
        <ShoppingList orders={orders} materials={materials} recipes={recipes} updateMaterial={updateMaterial} />
      </div>


      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Recent Orders with Bag Name and Yarn Color */}
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-stone-200 shadow-2xs min-w-0">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-stone-100">
            <h3 className="text-base sm:text-lg font-serif font-bold text-stone-900">Recent Customer Orders</h3>
            <span className="text-xs text-stone-400">Latest 5 orders</span>
          </div>

          <div className="space-y-3 min-w-0">
            {sortedOrders.slice(0, 5).map(order => {
              const recipe = recipes.find(r => r.id === order.recipeId);
              const material = !recipe ? materials.find(m => m.id === order.recipeId) : null;
              let colorDisplay = order.yarnColorName;
              if (!colorDisplay && order.actualMaterials) {
                const yarnMats = order.actualMaterials.filter(rm => {
                  const m = materials.find(x => x.id === rm.materialId);
                  return m?.category === 'Yarn' || m?.unit === 'skeins';
                });
                colorDisplay = yarnMats.map(rm => {
                  const m = materials.find(x => x.id === rm.materialId);
                  return `${m?.name || 'Yarn'} (${rm.quantity} skeins)`;
                }).join(', ');
              }

              return (
                <div key={order.id} className="p-3.5 bg-stone-50/70 hover:bg-stone-50 rounded-xl border border-stone-200/60 transition-colors flex items-center justify-between gap-3 min-w-0">
                  <div className="space-y-0.5 min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <p className="font-semibold text-stone-900 text-xs sm:text-sm truncate" title={recipe?.name || material?.name || 'Custom Bag'}>
                        {recipe?.name || material?.name || 'Custom Bag'}
                      </p>
                      {colorDisplay && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-purple-100 text-purple-800 shrink-0 truncate max-w-[120px]">
                          🎨 {colorDisplay}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-stone-500 truncate">{order.customerName} &bull; {order.date}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs sm:text-sm font-bold text-stone-900 mb-0.5 font-mono">
                      ${(typeof order.customPrice === 'number' ? order.customPrice : (typeof recipe?.retailPrice === 'number' ? recipe.retailPrice : (parseFloat(String(recipe?.retailPrice)) || 0))).toFixed(2)}
                    </p>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${
                      (order.status === 'Paid & Complete') ? 'bg-green-100 text-green-800' :
                      order.status === 'Unpaid & Complete' ? 'bg-rose-100 text-rose-800' :
                      order.status === 'Crocheting' || (order.status as any) === 'In Progress' ? 'bg-amber-100 text-amber-800' :
                      'bg-stone-100 text-stone-700'
                    }`}>
                      {order.status === 'Crocheting' ? '🧶 Crocheting' : order.status}
                    </span>
                  </div>
                </div>
              );
            })}
            {sortedOrders.length === 0 && <p className="text-stone-500 text-sm py-4 text-center">No orders yet.</p>}
          </div>
        </div>
        
        {/* Low Stock Alerts */}
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-stone-200 shadow-2xs min-w-0">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-stone-100">
            <h3 className="text-base sm:text-lg font-serif font-bold text-stone-900 flex items-center gap-2">
              <AlertTriangle size={18} className="text-amber-500" /> Low Stock Alerts
            </h3>
            <span className="text-xs text-stone-400">{lowStockItems.length} item(s) alerting</span>
          </div>

          <div className="space-y-3 min-w-0">
            {lowStockItems.map(material => {
              const onOrder = committedStockMap.get(material.id) || 0;
              return (
              <div key={material.id} className="flex justify-between items-center p-3 bg-red-50/80 border border-red-200/80 text-red-950 rounded-xl gap-3 min-w-0">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0 mb-0.5">
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-red-200/70 text-red-800 shrink-0">
                      {material.category || 'Item'}
                    </span>
                    <span className="font-semibold text-xs sm:text-sm truncate" title={material.name}>{material.name}</span>
                  </div>
                  <span className="text-[11px] text-red-700 block truncate">Committed to active orders: {onOrder} {material.unit}</span>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-bold text-red-700 text-xs sm:text-sm">{material.stock} {material.unit}</span>
                  <span className="block text-[10px] text-red-600 font-medium whitespace-nowrap">{material.stock < onOrder ? 'Shortage!' : 'Zero net stock'}</span>
                </div>
              </div>
            )})}
            {lowStockItems.length === 0 && (
              <div className="text-center py-6 text-stone-500">
                <CheckCircle2 size={32} className="mx-auto text-green-500 mb-2" />
                <p className="text-sm font-medium text-stone-700">All materials well stocked!</p>
                <p className="text-xs text-stone-400 mt-0.5">You have sufficient materials in stock for all active orders.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, subtitle, icon }: { title: string, value: string, subtitle: string, icon?: React.ReactNode }) {
  return (
    <div className="bg-white p-4 sm:p-5 rounded-2xl border border-stone-200 shadow-2xs flex flex-col justify-between min-w-0">
      <div className="flex items-center justify-between mb-2 gap-2 min-w-0">
        <h3 className="text-[11px] font-bold text-stone-500 uppercase tracking-wider truncate">{title}</h3>
        {icon && <div className="shrink-0">{icon}</div>}
      </div>
      <div className="min-w-0">
        <p className="text-xl sm:text-2xl lg:text-3xl font-serif font-bold text-stone-900 mb-0.5 truncate" title={value}>{value}</p>
        <p className="text-[11px] text-stone-400 truncate">{subtitle}</p>
      </div>
    </div>
  );
}
