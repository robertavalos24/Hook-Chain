import React, { useState, useEffect, useMemo } from 'react';
import {
  Compass,
  MapPin,
  Calendar,
  Clock,
  DollarSign,
  ShoppingBag,
  Plus,
  Edit2,
  Trash2,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  X,
  CreditCard,
  TrendingUp,
  Store,
  ArrowRight,
  Filter
} from 'lucide-react';
import {
  subscribeToMarkets,
  addFirestoreMarket,
  updateFirestoreMarket,
  deleteFirestoreMarket,
  StudioMarket
} from '../lib/firebase';
import MarketQrCard from './MarketQrCard';

interface StudioMarketsHubProps {
  orders?: any[];
  onOpenPosWithMarket?: (marketId: string, marketName: string) => void;
  showToast?: (msg: string) => void;
}

export const StudioMarketsHub: React.FC<StudioMarketsHubProps> = ({
  orders = [],
  onOpenPosWithMarket,
  showToast = (msg: string) => console.log(msg)
}) => {
  const [markets, setMarkets] = useState<StudioMarket[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'upcoming' | 'active' | 'past'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Add / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingMarket, setEditingMarket] = useState<StudioMarket | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [isQrCardOpen, setIsQrCardOpen] = useState<boolean>(false);

  // Form State
  const [formState, setFormState] = useState({
    name: '',
    venueAddress: '',
    location: '',
    startDate: '',
    endDate: '',
    startTime: '',
    endTime: '',
    status: 'upcoming' as 'upcoming' | 'active' | 'past' | 'confirmed' | 'completed',
    boothFee: 0,
    notes: '',
    showOnSite: true
  });

  // Subscribe in real-time to Firestore markets
  useEffect(() => {
    setIsLoading(true);
    const unsubscribe = subscribeToMarkets(
      (firestoreMarkets) => {
        setMarkets(firestoreMarkets);
        setIsLoading(false);
      },
      (err) => {
        console.warn('Markets fetch error, loading from local cache:', err);
        setMarkets((current) => {
          if (current.length > 0) return current;
          try {
            const cached = JSON.parse(localStorage.getItem('hc_markets') || '[]');
            return Array.isArray(cached) ? cached : [];
          } catch (_) {
            return [];
          }
        });
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // Compute live sales stats per market from real studio orders
  const marketSalesStats = useMemo(() => {
    const statsMap: Record<string, { bagsSold: number; grossRevenue: number }> = {};

    orders.forEach((o) => {
      const isMarketOrder =
        o.origin === 'Market_POS' ||
        Boolean(o.marketId) ||
        Boolean(o.marketName);

      if (isMarketOrder) {
        const mKey = String(o.marketId || o.marketName || 'unassigned').trim().toLowerCase();
        if (!statsMap[mKey]) {
          statsMap[mKey] = { bagsSold: 0, grossRevenue: 0 };
        }

        const itemsCount = Array.isArray(o.items) && o.items.length > 0
          ? o.items.reduce((acc: number, it: any) => acc + (Number(it.quantity) || 1), 0)
          : 1;

        const rev = Number(o.totalAmount || o.customPrice || o.retailPrice || 0);
        statsMap[mKey].bagsSold += itemsCount;
        statsMap[mKey].grossRevenue += rev;
      }
    });

    return statsMap;
  }, [orders]);

  // Overall studio vs market analytics ("keep track of where I sell best")
  const salesAnalytics = useMemo(() => {
    let totalMarketRevenue = 0;
    let totalMarketBags = 0;
    let totalStudioRevenue = 0;
    let totalStudioBags = 0;

    const venueTotals: Record<string, { name: string; revenue: number; bags: number }> = {};

    orders.forEach((o) => {
      const rev = Number(o.totalAmount || o.customPrice || o.retailPrice || 0);
      const itemsCount = Array.isArray(o.items) && o.items.length > 0
        ? o.items.reduce((acc: number, it: any) => acc + (Number(it.quantity) || 1), 0)
        : 1;

      if (o.origin === 'Market_POS' || o.marketName || o.marketId) {
        totalMarketRevenue += rev;
        totalMarketBags += itemsCount;
        const venueName = o.marketName || 'Artisan Pop-up Market';
        if (!venueTotals[venueName]) {
          venueTotals[venueName] = { name: venueName, revenue: 0, bags: 0 };
        }
        venueTotals[venueName].revenue += rev;
        venueTotals[venueName].bags += itemsCount;
      } else {
        totalStudioRevenue += rev;
        totalStudioBags += itemsCount;
        const venueName = o.origin === 'Studio_In_Person' ? 'Studio In-Person Sales' : 'Bespoke Studio Commissions';
        if (!venueTotals[venueName]) {
          venueTotals[venueName] = { name: venueName, revenue: 0, bags: 0 };
        }
        venueTotals[venueName].revenue += rev;
        venueTotals[venueName].bags += itemsCount;
      }
    });

    // Determine top performing venue
    let bestVenue = { name: 'Dallas Studio Atelier', revenue: totalStudioRevenue, bags: totalStudioBags };
    Object.values(venueTotals).forEach((vt) => {
      if (vt.revenue > bestVenue.revenue) {
        bestVenue = vt;
      }
    });

    return {
      totalMarketRevenue,
      totalMarketBags,
      totalStudioRevenue,
      totalStudioBags,
      bestVenue
    };
  }, [orders]);

  // Filtered markets
  const filteredMarkets = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];

    return markets.filter((m) => {
      // Status filter
      if (statusFilter === 'upcoming') {
        const isUp = m.status === 'upcoming' || m.status === 'confirmed' || (m.startDate && m.startDate > todayStr);
        if (!isUp) return false;
      } else if (statusFilter === 'active') {
        const isAct = m.status === 'active' || (m.startDate && m.startDate <= todayStr && (!m.endDate || m.endDate >= todayStr));
        if (!isAct) return false;
      } else if (statusFilter === 'past') {
        const isPast = m.status === 'past' || m.status === 'completed' || (m.endDate && m.endDate < todayStr);
        if (!isPast) return false;
      }

      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = (m.name || '').toLowerCase().includes(q);
        const matchLocation = (m.location || m.venueAddress || '').toLowerCase().includes(q);
        const matchNotes = (m.notes || '').toLowerCase().includes(q);
        if (!matchName && !matchLocation && !matchNotes) return false;
      }

      return true;
    });
  }, [markets, statusFilter, searchQuery]);

  const handleOpenAddModal = () => {
    setEditingMarket(null);
    setFormState({
      name: '',
      venueAddress: '',
      location: '',
      startDate: new Date().toISOString().split('T')[0],
      endDate: '',
      startTime: '10:00 AM',
      endTime: '4:00 PM',
      status: 'upcoming',
      boothFee: 0,
      notes: '',
      showOnSite: true
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (market: StudioMarket) => {
    setEditingMarket(market);
    setFormState({
      name: market.name || '',
      venueAddress: market.venueAddress || market.location || '',
      location: market.location || market.venueAddress || '',
      startDate: market.startDate || '',
      endDate: market.endDate || '',
      startTime: (market as any).startTime || '',
      endTime: (market as any).endTime || '',
      status: (market.status as any) || 'upcoming',
      boothFee: Number(market.boothFee) || 0,
      notes: market.notes || '',
      showOnSite: (market as any).hideFromSite !== true
    });
    setIsModalOpen(true);
  };

  const handleSaveMarket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.name.trim()) {
      showToast('❌ Market name is required.');
      return;
    }

    setIsSaving(true);
    try {
      const payload: Partial<StudioMarket> = {
        name: formState.name.trim(),
        venueAddress: formState.venueAddress.trim() || formState.location.trim(),
        location: formState.venueAddress.trim() || formState.location.trim(),
        startDate: formState.startDate,
        endDate: formState.endDate || formState.startDate,
        datesDescription: formState.startDate ? `${formState.startDate}${formState.endDate ? ` to ${formState.endDate}` : ''}` : '',
        boothFee: Number(formState.boothFee) || 0,
        status: formState.status,
        notes: formState.notes.trim(),
        hideFromSite: !formState.showOnSite,
        ...(formState.startTime ? { startTime: formState.startTime } : {}),
        ...(formState.endTime ? { endTime: formState.endTime } : {})
      };

      if (editingMarket) {
        await updateFirestoreMarket(editingMarket.id, payload);
        showToast(`✅ Market "${formState.name}" updated successfully.`);
      } else {
        await addFirestoreMarket(payload);
        showToast(`✅ New market "${formState.name}" added to studio registry.`);
      }

      setIsModalOpen(false);
      setEditingMarket(null);
    } catch (err: any) {
      console.error('Save market error:', err);
      showToast(`❌ Error saving market: ${err.message || 'Please retry.'}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteMarket = async (marketId: string, marketName: string) => {
    try {
      await deleteFirestoreMarket(marketId);
      showToast(`🗑️ Market "${marketName}" deleted from studio records.`);
      setDeleteConfirmId(null);
    } catch (err: any) {
      console.error('Delete market error:', err);
      showToast(`❌ Error deleting market: ${err.message || 'Please retry.'}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Metrics Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#1C1917] tracking-tight">
              Markets &amp; Pop-up Events
            </h2>
            <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-teal-50 text-[#7A5D33] border border-teal-200 font-semibold">
              {markets.length} Recorded
            </span>
          </div>
          <p className="text-xs text-stone-500 font-sans mt-0.5">
            Organize upcoming, active, and past artisan pop-ups, track venue sales, and launch the POS Register.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/find-us"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border border-stone-300 text-stone-800 hover:bg-stone-100 transition-colors min-h-[44px]"
          >
            <ExternalLink size={15} />
            <span>See the public page</span>
          </a>
          <button
            type="button"
            data-testid="open-qr-card"
            onClick={() => setIsQrCardOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border border-stone-300 text-stone-800 hover:bg-stone-100 transition-colors cursor-pointer min-h-[44px]"
          >
            <CreditCard size={15} />
            <span>Print QR card</span>
          </button>
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#1C1917] text-white hover:bg-[#7A5D33] transition-colors cursor-pointer shadow-xs min-h-[44px]"
          >
            <Plus size={15} />
            <span>Add New Market</span>
          </button>
        </div>
      </div>

      {/* Analytics Cards: "Keep Track of Where I Sell Best" */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-stone-500 text-xs font-mono mb-1.5">
            <span>TOP PERFORMING VENUE</span>
            <TrendingUp size={15} className="text-[#7A5D33]" />
          </div>
          <div className="font-serif font-bold text-lg text-stone-900 truncate" title={salesAnalytics.bestVenue.name}>
            {salesAnalytics.bestVenue.name}
          </div>
          <div className="text-xs font-mono text-[#7A5D33] font-semibold mt-1">
            ${salesAnalytics.bestVenue.revenue.toFixed(2)} &bull; {salesAnalytics.bestVenue.bags} bag{salesAnalytics.bestVenue.bags !== 1 ? 's' : ''} sold
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-stone-500 text-xs font-mono mb-1.5">
            <span>MARKET POP-UP SALES</span>
            <Store size={15} className="text-emerald-700" />
          </div>
          <div className="font-serif font-bold text-xl text-stone-900">
            ${salesAnalytics.totalMarketRevenue.toFixed(2)}
          </div>
          <div className="text-xs font-mono text-stone-500 mt-1">
            {salesAnalytics.totalMarketBags} pieces sold at markets
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-stone-500 text-xs font-mono mb-1.5">
            <span>STUDIO IN-PERSON SALES</span>
            <Compass size={15} className="text-amber-700" />
          </div>
          <div className="font-serif font-bold text-xl text-stone-900">
            ${salesAnalytics.totalStudioRevenue.toFixed(2)}
          </div>
          <div className="text-xs font-mono text-stone-500 mt-1">
            {salesAnalytics.totalStudioBags} bespoke &amp; studio pieces
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-stone-500 text-xs font-mono mb-1.5">
            <span>ACTIVE POP-UP RATIO</span>
            <ShoppingBag size={15} className="text-stone-700" />
          </div>
          <div className="font-serif font-bold text-xl text-stone-900">
            {salesAnalytics.totalMarketRevenue + salesAnalytics.totalStudioRevenue > 0
              ? `${Math.round((salesAnalytics.totalMarketRevenue / (salesAnalytics.totalMarketRevenue + salesAnalytics.totalStudioRevenue)) * 100)}%`
              : '0%'}
          </div>
          <div className="text-xs font-mono text-stone-500 mt-1">
            Market revenue share of total
          </div>
        </div>
      </div>

      {/* Filter Tabs and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-stone-200 shadow-2xs">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-mono font-medium transition-colors cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-[#1C1917] text-white font-semibold'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            All ({markets.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('upcoming')}
            className={`px-3 py-1.5 rounded-xl text-xs font-mono font-medium transition-colors cursor-pointer ${
              statusFilter === 'upcoming'
                ? 'bg-[#7A5D33] text-white font-semibold'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            Upcoming
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('active')}
            className={`px-3 py-1.5 rounded-xl text-xs font-mono font-medium transition-colors cursor-pointer ${
              statusFilter === 'active'
                ? 'bg-emerald-700 text-white font-semibold'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            Active / Today
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('past')}
            className={`px-3 py-1.5 rounded-xl text-xs font-mono font-medium transition-colors cursor-pointer ${
              statusFilter === 'past'
                ? 'bg-stone-700 text-white font-semibold'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            Past &amp; Completed
          </button>
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <input
            type="text"
            placeholder="Search venue or event name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs bg-stone-50 border border-stone-200 focus:outline-none focus:border-[#7A5D33] font-sans"
          />
          <Filter size={13} className="absolute left-2.5 top-2.5 text-stone-400" />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-2 text-stone-400 hover:text-stone-700"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Markets Cards Grid */}
      {isLoading ? (
        <div className="p-12 text-center text-stone-400 font-mono text-xs">
          Connecting to Firestore markets collection...
        </div>
      ) : filteredMarkets.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center">
          <Store size={36} className="mx-auto text-stone-300 mb-3" />
          <h3 className="font-serif font-bold text-stone-800 text-base mb-1">
            {searchQuery ? 'No Matching Markets' : 'No Markets in This Category'}
          </h3>
          <p className="text-xs text-stone-500 max-w-md mx-auto mb-4">
            {searchQuery
              ? `No markets matched "${searchQuery}". Try clearing the search term.`
              : 'Add your upcoming pop-up markets, Dallas craft events, or gay bingo appearances to keep track of sales and booth fees.'}
          </p>
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#1C1917] text-white hover:bg-[#7A5D33] transition-colors cursor-pointer"
          >
            <Plus size={14} />
            <span>Add First Market</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredMarkets.map((market) => {
            const mKey = String(market.id || market.name || '').trim().toLowerCase();
            const mNameKey = String(market.name || '').trim().toLowerCase();
            const stats = marketSalesStats[mKey] || marketSalesStats[mNameKey] || {
              bagsSold: (market as any).bagsSold || 0,
              grossRevenue: (market as any).grossRevenue || 0
            };

            const isCompleted = market.status === 'completed' || market.status === 'past';
            const isActive = market.status === 'active';

            return (
              <div
                key={market.id}
                className="bg-white rounded-2xl border border-stone-200 p-5 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between"
              >
                <div>
                  {/* Card Header & Status Badge */}
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-serif font-bold text-stone-900 text-lg leading-tight break-words">
                        {market.name}
                      </h3>
                      <div className="flex items-center gap-1.5 text-stone-500 text-xs mt-1">
                        <MapPin size={13} className="text-[#7A5D33] shrink-0" />
                        <span className="truncate max-w-[200px]" title={market.venueAddress || market.location || 'Dallas, TX 75219'}>
                          {market.venueAddress || market.location || 'Dallas, TX 75219'}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold uppercase tracking-wider shrink-0 ${
                        isActive
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : isCompleted
                          ? 'bg-stone-100 text-stone-600 border border-stone-200'
                          : 'bg-teal-50 text-[#7A5D33] border border-teal-200'
                      }`}
                    >
                      {isActive ? '● Live Today' : isCompleted ? 'Completed' : 'Upcoming'}
                    </span>
                  </div>

                  {/* Dates & Times */}
                  <div className="space-y-1.5 my-3 pt-3 border-t border-stone-100 text-xs text-stone-600">
                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      <Calendar size={13} className="text-stone-400" />
                      <span>
                        {market.startDate || 'Date TBA'}
                        {market.endDate && market.endDate !== market.startDate ? ` – ${market.endDate}` : ''}
                      </span>
                    </div>

                    {((market as any).startTime || (market as any).endTime) && (
                      <div className="flex items-center gap-2 font-mono text-[11px] text-stone-500">
                        <Clock size={13} className="text-stone-400" />
                        <span>
                          {(market as any).startTime || '10:00 AM'}
                          {(market as any).endTime ? ` – ${(market as any).endTime}` : ''}
                        </span>
                      </div>
                    )}

                    {Number(market.boothFee) > 0 && (
                      <div className="flex items-center gap-2 font-mono text-[11px] text-stone-700">
                        <DollarSign size={13} className="text-amber-700" />
                        <span>Booth / Space Fee: ${Number(market.boothFee).toFixed(2)}</span>
                      </div>
                    )}

                    {market.notes && (
                      <p className="text-[11px] text-stone-500 italic mt-2 line-clamp-2">
                        &ldquo;{market.notes}&rdquo;
                      </p>
                    )}
                  </div>

                  {/* Live Performance Strip */}
                  <div className="bg-[#FAF8F5] rounded-xl p-2.5 my-3 flex items-center justify-between border border-stone-200/60 font-mono text-xs">
                    <div>
                      <span className="text-[10px] text-stone-400 uppercase tracking-wider block">Bags Sold</span>
                      <span className="font-bold text-stone-900">{stats.bagsSold} pcs</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-stone-400 uppercase tracking-wider block">Gross Sales</span>
                      <span className="font-bold text-[#7A5D33]">${stats.grossRevenue.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                {/* Bottom Actions */}
                <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(market)}
                      className="p-2 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer"
                      title="Edit Market Details"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmId(market.id)}
                      className="p-2 text-stone-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      title="Delete Market Record"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  {onOpenPosWithMarket && (
                    <button
                      type="button"
                      onClick={() => onOpenPosWithMarket(market.id, market.name)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-bold bg-[#7A5D33] text-white hover:bg-[#006666] transition-colors cursor-pointer shadow-2xs"
                      title="Launch POS Register for this Market"
                    >
                      <CreditCard size={13} />
                      <span>Ring Up in POS</span>
                      <ArrowRight size={13} />
                    </button>
                  )}
                </div>

                {/* Inline Delete Confirmation */}
                {deleteConfirmId === market.id && (
                  <div className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs">
                    <p className="font-semibold text-rose-900 mb-2">
                      Delete &ldquo;{market.name}&rdquo;?
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDeleteMarket(market.id, market.name)}
                        className="px-2.5 py-1 bg-rose-600 text-white rounded-lg font-mono font-bold hover:bg-rose-700 cursor-pointer"
                      >
                        Yes, Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmId(null)}
                        className="px-2.5 py-1 bg-white text-stone-700 border border-stone-200 rounded-lg font-mono hover:bg-stone-100 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ADD / EDIT MARKET MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h3 className="font-serif font-bold text-xl text-stone-900">
                  {editingMarket ? 'Edit Market Details' : 'Add New Market / Pop-up'}
                </h3>
                <p className="text-xs text-stone-500 font-sans mt-0.5">
                  Record venue logistics and link with in-person POS sales.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-stone-400 hover:text-stone-700 rounded-full hover:bg-stone-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveMarket} className="space-y-4 text-xs font-sans">
              <div>
                <label className="block text-stone-700 font-semibold mb-1">
                  Market / Event Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Quarterly Market, Gay Bingo, Oak Lawn Pop-Up"
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33]"
                />
              </div>

              <div>
                <label className="block text-stone-700 font-semibold mb-1">
                  Venue / Location Address
                </label>
                <input
                  type="text"
                  placeholder="e.g. Quarterly Coffee, S4 Rose Room, The Dallas Eagle"
                  value={formState.venueAddress}
                  onChange={(e) => setFormState({ ...formState, venueAddress: e.target.value, location: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-stone-700 font-semibold mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={formState.startDate}
                    onChange={(e) => setFormState({ ...formState, startDate: e.target.value })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-stone-700 font-semibold mb-1">
                    End Date (if multi-day)
                  </label>
                  <input
                    type="date"
                    value={formState.endDate}
                    onChange={(e) => setFormState({ ...formState, endDate: e.target.value })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-stone-700 font-semibold mb-1">
                    Start Time
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 10:00 AM"
                    value={formState.startTime}
                    onChange={(e) => setFormState({ ...formState, startTime: e.target.value })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-stone-700 font-semibold mb-1">
                    End Time
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 4:00 PM"
                    value={formState.endTime}
                    onChange={(e) => setFormState({ ...formState, endTime: e.target.value })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-stone-700 font-semibold mb-1">
                    Event Status
                  </label>
                  <select
                    value={formState.status}
                    onChange={(e) => setFormState({ ...formState, status: e.target.value as any })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33]"
                  >
                    <option value="upcoming">Upcoming</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="active">Active / In-Progress</option>
                    <option value="completed">Completed / Past</option>
                  </select>
                </div>
                <div>
                  <label className="block text-stone-700 font-semibold mb-1">
                    Booth Fee ($)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={formState.boothFee || ''}
                    onChange={(e) => setFormState({ ...formState, boothFee: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33] font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-stone-700 font-semibold mb-1">
                  Notes / Setup Requirements
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. 10x10 space, 1 table, brings Square POS card reader, banner"
                  value={formState.notes}
                  onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33]"
                />
              </div>

              <label className="flex items-start gap-3 p-3 rounded-xl bg-stone-50 border border-stone-200 cursor-pointer">
                <input
                  type="checkbox"
                  data-testid="market-show-on-site"
                  checked={formState.showOnSite}
                  onChange={(e) => setFormState({ ...formState, showOnSite: e.target.checked })}
                  className="mt-0.5 h-4 w-4 accent-[#7A5D33]"
                />
                <span className="text-stone-700">
                  <span className="font-semibold block">Show on the website</span>
                  <span className="text-xs text-stone-500">Listed on hookandchain.co/find-us with the name, place, dates and times. Booth fees and notes stay private.</span>
                </span>
              </label>

              <div className="pt-3 border-t border-stone-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-stone-200 rounded-xl text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 bg-[#7A5D33] hover:bg-[#006666] text-white rounded-xl font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? 'Saving to Firestore...' : editingMarket ? 'Save Changes' : 'Add Market'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <MarketQrCard isOpen={isQrCardOpen} onClose={() => setIsQrCardOpen(false)} />
    </div>
  );
};
