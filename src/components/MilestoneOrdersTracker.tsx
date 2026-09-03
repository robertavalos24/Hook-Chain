import React, { useState, useMemo } from 'react';
import { Order, Recipe, Material } from '../types';
import { 
  Trophy, Award, Sparkles, Star, TrendingUp, CheckCircle2, 
  Package, Scissors, Truck, ShieldCheck, Layers, Box, ChevronRight, ChevronDown, ChevronUp,
  ExternalLink, Search, Filter, Flame, Crown, Gem
} from 'lucide-react';
import { 
  getNextStudioMilestoneStats, 
  getStudioOrderMilestone, 
  getCustomerOrderMilestone, 
  CRAFTING_MILESTONE_DEFS 
} from '../utils/milestones';

interface MilestoneOrdersTrackerProps {
  orders: Order[];
  recipes: Recipe[];
  materials: Material[];
  onSelectOrder?: (order: Order) => void;
}

export function MilestoneOrdersTracker({ 
  orders, 
  recipes, 
  materials, 
  onSelectOrder 
}: MilestoneOrdersTrackerProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'all_milestones' | 'crafting_stages'>('all_milestones');

  const stats = useMemo(() => getNextStudioMilestoneStats(orders), [orders]);

  const filteredAchieved = useMemo(() => {
    if (!searchTerm.trim()) return stats.achievedMilestones;
    const q = searchTerm.toLowerCase();
    return stats.achievedMilestones.filter(({ order, info }) => {
      const recipe = recipes.find(r => r.id === order.recipeId);
      const mat = materials.find(m => m.id === order.recipeId);
      const bagName = recipe?.name || mat?.name || 'Custom Bag';
      return (
        order.id.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        info.title.toLowerCase().includes(q) ||
        info.award.toLowerCase().includes(q) ||
        bagName.toLowerCase().includes(q)
      );
    });
  }, [stats.achievedMilestones, searchTerm, recipes, materials]);

  return (
    <div className="bg-white rounded-2xl border border-stone-200 shadow-2xs overflow-hidden">
      {/* Header with gradient banner */}
      <div className="bg-gradient-to-r from-stone-900 via-stone-800 to-amber-950 p-6 text-white relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 opacity-10 pointer-events-none">
          <Trophy size={180} />
        </div>

        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-300">
                <Trophy size={22} />
              </div>
              <div>
                <span className="text-[11px] font-bold tracking-wider uppercase text-amber-300">
                  Studio Order Tracker
                </span>
                <h3 className="text-xl sm:text-2xl font-serif font-bold text-white">
                  Milestone Orders & Progress
                </h3>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-400 text-stone-950 shadow-xs flex items-center gap-1.5">
                <Sparkles size={13} />
                <span>{stats.achievedCount} Milestones</span>
              </span>
              <button
                type="button"
                onClick={() => setIsCollapsed(prev => !prev)}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/20 text-stone-200 border border-white/20 transition-colors flex items-center gap-1 cursor-pointer shrink-0"
                title={isCollapsed ? "Expand milestone tracker" : "Minimize milestone tracker"}
              >
                <span>{isCollapsed ? 'Show Progress' : 'Minimize'}</span>
                {isCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
              </button>
            </div>
          </div>

          {!isCollapsed && (
            <>
              {/* Next Milestone Progress Bar */}
              <div className="bg-white/10 backdrop-blur-md rounded-xl p-4 border border-white/10 mt-3">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-stone-100">
                    <Flame size={16} className="text-amber-400" />
                    <span>Next Target: Milestone Order #{stats.nextMilestone}</span>
                  </div>
                  <div className="text-xs text-amber-200 font-mono font-medium">
                    {stats.ordersRemaining === 0 
                      ? 'Milestone Reached! 🎉' 
                      : `${stats.ordersRemaining} more order${stats.ordersRemaining === 1 ? '' : 's'} to unlock!`}
                  </div>
                </div>

                <div className="w-full bg-stone-950/60 rounded-full h-3.5 p-0.5 overflow-hidden border border-white/10 relative">
                  <div 
                    className="bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-300 h-full rounded-full transition-all duration-700 relative shadow-sm"
                    style={{ width: `${Math.max(5, stats.progressPercent)}%` }}
                  >
                    <div className="absolute inset-0 bg-white/20 animate-pulse rounded-full" />
                  </div>
                </div>

                <div className="flex justify-between items-center text-[11px] text-stone-300 mt-2 font-medium">
                  <span>{stats.currentCount} Lifetime Orders</span>
                  <span className="text-amber-300 font-bold">{stats.progressPercent}% of Goal</span>
                  <span>Milestone #{stats.nextMilestone}</span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {!isCollapsed && (
        <>
          {/* Navigation Sub-Tabs */}
      <div className="border-b border-stone-200 px-6 pt-4 flex items-center justify-between bg-stone-50/50">
        <div className="flex gap-2">
          <button
            onClick={() => setViewMode('all_milestones')}
            className={`pb-3 text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors border-b-2 cursor-pointer ${
              viewMode === 'all_milestones'
                ? 'border-amber-600 text-stone-900'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <Crown size={15} className={viewMode === 'all_milestones' ? 'text-amber-600' : ''} />
            <span>Milestone Orders Hall of Fame ({stats.achievedCount})</span>
          </button>
          
          <button
            onClick={() => setViewMode('crafting_stages')}
            className={`pb-3 text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors border-b-2 cursor-pointer ${
              viewMode === 'crafting_stages'
                ? 'border-amber-600 text-stone-900'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <Scissors size={15} className={viewMode === 'crafting_stages' ? 'text-amber-600' : ''} />
            <span>Crafting Milestone Stages ({CRAFTING_MILESTONE_DEFS.length} Steps)</span>
          </button>
        </div>

        {viewMode === 'all_milestones' && (
          <div className="hidden sm:block pb-3">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                placeholder="Search milestone..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="pl-7 pr-3 py-1 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-stone-400 w-44"
              />
            </div>
          </div>
        )}
      </div>

      {/* Content Area */}
      <div className="p-6">
        {viewMode === 'all_milestones' ? (
          <div>
            {filteredAchieved.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredAchieved.map(({ order, info }) => {
                  const recipe = recipes.find(r => r.id === order.recipeId);
                  const mat = materials.find(m => m.id === order.recipeId);
                  const bagName = recipe?.name || mat?.name || 'Custom Handmade Bag';
                  const price = order.customPrice || (recipe?.retailPrice || (mat?.unitCost || 0));
                  const custMilestone = getCustomerOrderMilestone(order, orders);

                  return (
                    <div
                      key={order.id}
                      onClick={() => onSelectOrder?.(order)}
                      className={`p-4 rounded-xl border transition-all duration-200 bg-stone-50/70 hover:bg-white hover:shadow-md cursor-pointer flex flex-col justify-between relative group ${
                        info.milestoneNumber === 1 
                          ? 'border-amber-300 bg-amber-50/40 hover:border-amber-400' 
                          : info.milestoneNumber >= 50
                            ? 'border-purple-300 bg-purple-50/30 hover:border-purple-400'
                            : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      {/* Top Milestone Badge */}
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500 text-white shadow-2xs">
                            <span>{info.iconEmoji}</span>
                            <span>{info.title}</span>
                          </span>

                          <span className="text-[11px] font-mono font-medium text-stone-400">
                            #{order.id.slice(-6).toUpperCase()}
                          </span>
                        </div>

                        <h4 className="text-sm font-bold text-stone-900 line-clamp-1 mt-1">
                          {bagName}
                        </h4>

                        <p className="text-xs text-stone-600 mt-0.5">
                          Customer: <span className="font-semibold text-stone-800">{order.customerName}</span>
                        </p>

                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-stone-200/80 text-stone-700 font-medium">
                            {custMilestone.badge}
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 font-semibold">
                            {info.award}
                          </span>
                        </div>
                      </div>

                      {/* Footer Info */}
                      <div className="mt-4 pt-3 border-t border-stone-200/60 flex items-center justify-between text-xs">
                        <span className="text-stone-500">
                          {new Date(order.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                        
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-stone-900 font-mono">
                            ${price.toFixed(2)}
                          </span>
                          <ChevronRight size={14} className="text-stone-400 group-hover:text-stone-800 transition-transform group-hover:translate-x-0.5" />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-10 bg-stone-50 rounded-xl border border-dashed border-stone-200 text-stone-500">
                <Trophy size={32} className="mx-auto text-amber-500/50 mb-2" />
                <p className="text-sm font-semibold text-stone-800">No milestone orders matching your query</p>
                <p className="text-xs text-stone-500 mt-1">
                  As you receive more orders, milestone markers (1st, 5th, 10th, 25th, 50th, 100th) will appear here automatically.
                </p>
              </div>
            )}
          </div>
        ) : (
          <div>
            <div className="mb-4">
              <h4 className="text-sm font-bold text-stone-900">Handcrafted Production Milestones</h4>
              <p className="text-xs text-stone-500 mt-0.5">
                Every custom bag order progresses through {CRAFTING_MILESTONE_DEFS.length} distinct artisanal milestones that sync live with the customer's Order Tracker.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {CRAFTING_MILESTONE_DEFS.map((m, idx) => (
                <div 
                  key={m.id}
                  className="p-4 rounded-xl border border-stone-200 bg-stone-50/60 flex flex-col justify-between"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-stone-900 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                      {idx + 1}
                    </div>
                    <div>
                      <h5 className="text-sm font-bold text-stone-900">{m.name}</h5>
                      <p className="text-xs text-stone-500 mt-1 leading-relaxed">{m.description}</p>
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-stone-200/60 flex items-center justify-between text-[11px]">
                    <span className="text-stone-400">Status Trigger:</span>
                    <span className="font-semibold px-2 py-0.5 rounded bg-stone-200 text-stone-800">
                      {m.targetStatus}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
        </>
      )}
    </div>
  );
}
