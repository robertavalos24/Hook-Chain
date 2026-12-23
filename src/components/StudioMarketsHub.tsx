import React, { useEffect, useMemo, useState } from 'react';
import {
  MapPin,
  Calendar,
  Clock,
  DollarSign,
  Plus,
  Pencil,
  Trash2,
  ExternalLink,
  X,
  QrCode,
  TrendingUp,
  Store,
  Globe,
  EyeOff,
  Search,
  AlertCircle
} from 'lucide-react';
import {
  subscribeToMarkets,
  addFirestoreMarket,
  updateFirestoreMarket,
  deleteFirestoreMarket,
  StudioMarket
} from '../lib/firebase';
import {
  dallasToday,
  marketTiming,
  marketWebsiteState,
  sortStudioMarkets,
  formatStudioMarketDates,
  formatStudioMarketTimes
} from '../lib/publicMarkets';
import { summarizeSalesByPlace } from '../lib/marketSales';
import { useBodyScrollLock } from '../lib/useBodyScrollLock';
import MarketQrCard from './MarketQrCard';

interface StudioMarketsHubProps {
  orders?: any[];
  /** Opens the register, starting on this market. */
  onOpenPosWithMarket?: (marketId: string, marketName: string) => void;
  showToast?: (msg: string, tone?: 'success' | 'error') => void;
}

type Timing = 'now' | 'upcoming' | 'past';
type TimingFilter = 'all' | Timing;

const WHEN_LABEL: Record<Timing, string> = { now: 'On now', upcoming: 'Upcoming', past: 'Past' };
const WHEN_STYLE: Record<Timing, string> = {
  now: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  upcoming: 'bg-[#F5F0E8] text-[#7A5D33] border-[#E0D3BC]',
  past: 'bg-stone-100 text-stone-600 border-stone-200'
};
const FILTERS: Array<{ id: TimingFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'now', label: 'On now' },
  { id: 'past', label: 'Past' }
];
const SITE_NOTE = {
  listed: 'On the website',
  hidden: 'Hidden from the website',
  'no-date': 'Not on the website yet: add a date',
  over: "Not on the website now that it's over"
} as const;
const EMPTY_TAB: Record<TimingFilter, { title: string; text: string }> = {
  all: {
    title: 'No markets yet',
    text: "Add the markets and pop-ups you're selling at. Each one shows here with its dates and what you sold there, and on the website once it has a date."
  },
  upcoming: { title: 'Nothing coming up', text: 'Add your next market and it shows here, and on the website once it has a date.' },
  now: { title: 'No market on today', text: 'A market shows here on the days it runs.' },
  past: { title: 'No past markets', text: 'A market moves here the day after its last day.' }
};

const isOverStatus = (status: unknown) => /past|completed|cancel/i.test(String(status || ''));
const money = (value: number) => `$${(Number(value) || 0).toFixed(2)}`;
const bagsText = (count: number) => `${count} bag${count === 1 ? '' : 's'}`;

const BLANK_FORM = {
  name: '',
  place: '',
  startDate: '',
  endDate: '',
  startTime: '',
  endTime: '',
  isOver: false,
  boothFee: '',
  notes: '',
  showOnSite: true
};

const FIELD = 'w-full px-3 py-2 min-h-[44px] bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33]';
const LABEL = 'block text-stone-700 font-semibold mb-1';

export const StudioMarketsHub: React.FC<StudioMarketsHubProps> = ({
  orders = [],
  onOpenPosWithMarket,
  showToast = () => {}
}) => {
  const [markets, setMarkets] = useState<StudioMarket[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  // 'none': the list is the shop's own. 'old-copy': only this device's earlier copy. 'nothing': no list at all.
  const [loadProblem, setLoadProblem] = useState<'none' | 'old-copy' | 'nothing'>('none');
  const [reloadCount, setReloadCount] = useState(0);
  const [filter, setFilter] = useState<TimingFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // The add / change pop-up
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingMarket, setEditingMarket] = useState<StudioMarket | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [form, setForm] = useState(BLANK_FORM);

  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isQrCardOpen, setIsQrCardOpen] = useState<boolean>(false);

  const today = dallasToday();

  // The shop's list of markets, kept up to date while this screen is open.
  useEffect(() => {
    setIsLoading(true);
    const unsubscribe = subscribeToMarkets(
      (loaded) => {
        setMarkets(loaded);
        setLoadProblem('none');
        setIsLoading(false);
      },
      (err) => {
        console.warn('Markets could not be loaded:', err);
        // Fall back on the copy this device kept from the last time the studio loaded, and say so.
        let earlier: StudioMarket[] = [];
        try {
          const cached = JSON.parse(localStorage.getItem('hc_markets') || '[]');
          if (Array.isArray(cached)) earlier = cached;
        } catch (_) {}
        setMarkets((current) => (current.length > 0 ? current : earlier));
        setLoadProblem(earlier.length > 0 ? 'old-copy' : 'nothing');
        setIsLoading(false);
      }
    );
    return () => unsubscribe();
  }, [reloadCount]);

  useBodyScrollLock(isModalOpen);

  const closeModal = () => {
    if (isSaving) return;
    setIsModalOpen(false);
    setEditingMarket(null);
  };

  // Escape closes the pop-up, unless a save is on its way.
  useEffect(() => {
    if (!isModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isModalOpen, isSaving]);

  // What sold where. A sale rung up at the studio is not a market sale, and a bag given away is not a sale.
  const sales = useMemo(() => summarizeSalesByPlace(orders, markets), [orders, markets]);

  const sorted = useMemo(() => sortStudioMarkets(markets, today), [markets, today]);
  const counts = useMemo(() => {
    const tally: Record<TimingFilter, number> = { all: sorted.length, now: 0, upcoming: 0, past: 0 };
    for (const market of sorted) tally[marketTiming(market, today)] += 1;
    return tally;
  }, [sorted, today]);

  const query = searchQuery.trim().toLowerCase();
  const shown = useMemo(
    () =>
      sorted.filter((market) => {
        if (filter !== 'all' && marketTiming(market, today) !== filter) return false;
        if (!query) return true;
        return [market.name, market.venueAddress, market.location, market.notes].some((text) =>
          String(text || '').toLowerCase().includes(query)
        );
      }),
    [sorted, filter, query, today]
  );

  const bestPlaceName = sales.best
    ? sales.best.place === 'market'
      ? sales.best.name || 'A market'
      : sales.best.place === 'studio'
      ? 'At the studio'
      : 'Website and custom orders'
    : '';

  const openAdd = () => {
    setEditingMarket(null);
    // Nothing is filled in ahead of time: a date or opening hours nobody typed would go on the website as fact.
    setForm(BLANK_FORM);
    setIsModalOpen(true);
  };

  const openChange = (market: StudioMarket) => {
    setEditingMarket(market);
    setForm({
      name: market.name || '',
      place: market.venueAddress || market.location || '',
      startDate: market.startDate || '',
      endDate: market.endDate && market.endDate !== market.startDate ? market.endDate : '',
      startTime: String((market as any).startTime || ''),
      endTime: String((market as any).endTime || ''),
      isOver: isOverStatus(market.status),
      boothFee: Number(market.boothFee) > 0 ? String(market.boothFee) : '',
      notes: market.notes || '',
      showOnSite: (market as any).hideFromSite !== true
    });
    setIsModalOpen(true);
  };

  const saveMarket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    const name = form.name.trim();
    if (!name) {
      showToast("Add the market's name.", 'error');
      return;
    }
    if (form.endDate && !form.startDate) {
      showToast('Add the start date as well as the end date.', 'error');
      return;
    }
    if (form.endDate && form.endDate < form.startDate) {
      showToast('The end date is before the start date. Change one of them.', 'error');
      return;
    }

    const place = form.place.trim();
    // "Over or cancelled" is the only status the owner sets by hand; otherwise the dates decide.
    const keptStatus = editingMarket && !isOverStatus(editingMarket.status) ? editingMarket.status : 'upcoming';
    const payload: Partial<StudioMarket> & Record<string, unknown> = {
      name,
      venueAddress: place,
      location: place,
      startDate: form.startDate,
      endDate: form.endDate || form.startDate,
      datesDescription: form.startDate ? `${form.startDate}${form.endDate ? ` to ${form.endDate}` : ''}` : '',
      boothFee: Number(form.boothFee) || 0,
      status: form.isOver ? 'completed' : keptStatus,
      notes: form.notes.trim(),
      hideFromSite: !form.showOnSite,
      // Always sent, so that emptying a time really clears it.
      startTime: form.startTime.trim(),
      endTime: form.endTime.trim()
    };

    setIsSaving(true);
    try {
      if (editingMarket) {
        const marketId = editingMarket.id;
        const saved = await updateFirestoreMarket(marketId, payload);
        if (!saved) {
          showToast("The market wasn't saved. Check your connection and try again.", 'error');
          return;
        }
        setMarkets((current) =>
          current.map((m) => (String(m.id) === String(marketId) ? ({ ...m, ...payload } as StudioMarket) : m))
        );
        showToast(`Market “${name}” saved.`);
      } else {
        const added = await addFirestoreMarket(payload);
        const market = added.market;
        if (!added.saved || !market) {
          showToast("The market wasn't added. Check your connection and try again.", 'error');
          return;
        }
        setMarkets((current) =>
          current.some((m) => String(m.id) === String(market.id))
            ? current.map((m) => (String(m.id) === String(market.id) ? market : m))
            : [...current, market]
        );
        showToast(`Market “${name}” added.`);
      }
      setIsModalOpen(false);
      setEditingMarket(null);
    } catch (err) {
      console.error('Market save problem:', err);
      showToast(
        editingMarket
          ? "The market wasn't saved. Check your connection and try again."
          : "The market wasn't added. Check your connection and try again.",
        'error'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const deleteMarket = async (market: StudioMarket) => {
    if (deletingId) return;
    setDeletingId(market.id);
    let deleted = false;
    try {
      deleted = await deleteFirestoreMarket(market.id);
    } catch (err) {
      console.error('Market delete problem:', err);
    }
    setDeletingId(null);
    if (!deleted) {
      showToast("The market wasn't deleted. Check your connection and try again.", 'error');
      return;
    }
    setMarkets((current) => current.filter((m) => String(m.id) !== String(market.id)));
    setDeleteConfirmId(null);
    showToast(`Market “${market.name}” deleted.`);
  };

  const statCard = (id: string, label: string, icon: React.ReactNode, value: string, detail: string) => (
    <div data-testid={`markets-stat-${id}`} className="bg-white rounded-2xl border border-stone-200 p-4 shadow-2xs">
      <div className="flex items-center justify-between gap-2 text-stone-600 text-xs mb-1.5">
        <span>{label}</span>
        {icon}
      </div>
      <div className="font-serif font-bold text-xl leading-tight text-stone-900 break-words">{value}</div>
      <div className="text-xs text-stone-500 mt-1">{detail}</div>
    </div>
  );

  const emptyText = EMPTY_TAB[filter];

  return (
    <div className="space-y-6" data-testid="markets-hub">
      {/* What this screen is for, and its three actions. The page's own title is in the bar above. */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <p className="text-sm text-stone-600 font-sans max-w-xl lg:flex-1 lg:min-w-0">
          Plan your markets, see what sold at each, and open the register when you're there.
        </p>

        <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
          <a
            href="/find-us"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border border-stone-300 text-stone-800 hover:bg-stone-100 transition-colors min-h-[44px]"
          >
            <ExternalLink size={15} aria-hidden="true" />
            <span>See the public page</span>
          </a>
          <button
            type="button"
            data-testid="open-qr-card"
            onClick={() => setIsQrCardOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border border-stone-300 text-stone-800 hover:bg-stone-100 transition-colors cursor-pointer min-h-[44px]"
          >
            <QrCode size={15} aria-hidden="true" />
            <span>Print QR card</span>
          </button>
          <button
            type="button"
            data-testid="add-market"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#1C1917] text-white hover:bg-[#7A5D33] transition-colors cursor-pointer shadow-xs min-h-[44px]"
          >
            <Plus size={15} aria-hidden="true" />
            <span>Add a market</span>
          </button>
        </div>
      </div>

      {/* Where the bags sell */}
      <div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {statCard(
            'best',
            'Where you sell most',
            <TrendingUp size={15} className="text-[#7A5D33] shrink-0" aria-hidden="true" />,
            sales.best ? bestPlaceName : 'No sales yet',
            sales.best ? `${money(sales.best.revenue)} from ${bagsText(sales.best.bags)}` : 'Your best-selling place shows here.'
          )}
          {statCard(
            'markets',
            'Sold at markets',
            <Store size={15} className="text-[#7A5D33] shrink-0" aria-hidden="true" />,
            money(sales.markets.revenue),
            sales.total > 0
              ? `${bagsText(sales.markets.bags)}, ${sales.marketShare}% of everything sold`
              : bagsText(sales.markets.bags)
          )}
          {statCard(
            'studio',
            'Sold at the studio',
            <MapPin size={15} className="text-[#7A5D33] shrink-0" aria-hidden="true" />,
            money(sales.studio.revenue),
            bagsText(sales.studio.bags)
          )}
          {statCard(
            'online',
            'Website and custom orders',
            <Globe size={15} className="text-[#7A5D33] shrink-0" aria-hidden="true" />,
            money(sales.online.revenue),
            bagsText(sales.online.bags)
          )}
        </div>
        <p className="text-xs text-stone-500 mt-2">Every sale so far is counted. Bags you gave away are left out.</p>
      </div>

      {loadProblem === 'old-copy' && (
        <div
          role="alert"
          data-testid="markets-load-problem"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-amber-50 border border-amber-300 text-amber-950 rounded-2xl p-4 text-sm"
        >
          <p className="flex items-start gap-2">
            <AlertCircle size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              The latest list couldn't be loaded. This is the copy this device kept from earlier, so it may be out of
              date.
            </span>
          </p>
          <button
            type="button"
            data-testid="markets-retry"
            onClick={() => setReloadCount((n) => n + 1)}
            className="shrink-0 px-4 py-2 min-h-[44px] rounded-xl text-xs font-semibold bg-[#1C1917] text-white hover:bg-[#7A5D33] transition-colors cursor-pointer"
          >
            Try again
          </button>
        </div>
      )}

      {loadProblem === 'nothing' && !isLoading ? (
        <div
          role="alert"
          data-testid="markets-load-problem"
          className="bg-white rounded-2xl border border-stone-200 p-10 text-center"
        >
          <AlertCircle size={32} className="mx-auto text-[#8F1D38] mb-3" aria-hidden="true" />
          <h3 className="font-serif font-bold text-stone-900 text-base mb-1">Your markets couldn't be loaded</h3>
          <p className="text-sm text-stone-600 max-w-md mx-auto mb-4">
            Nothing has been lost. Check your connection and try again.
          </p>
          <button
            type="button"
            data-testid="markets-retry"
            onClick={() => setReloadCount((n) => n + 1)}
            className="inline-flex items-center px-4 py-2 min-h-[44px] rounded-xl text-xs font-semibold bg-[#1C1917] text-white hover:bg-[#7A5D33] transition-colors cursor-pointer"
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          {/* Which markets to show */}
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-stone-200 shadow-2xs">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0" role="group" aria-label="Which markets to show">
              {FILTERS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`markets-filter-${tab.id}`}
                  aria-pressed={filter === tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    filter === tab.id
                      ? 'bg-[#1C1917] text-white shadow-xs font-semibold'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {tab.label} ({counts[tab.id]})
                </button>
              ))}
            </div>

            <div className="relative flex-1 lg:max-w-xs">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none" aria-hidden="true" />
              <input
                type="search"
                data-testid="markets-search"
                aria-label="Search markets"
                placeholder="Search by name or place"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 min-h-[44px] rounded-xl text-sm bg-stone-50 border border-stone-200 focus:outline-none focus:border-[#7A5D33] font-sans"
              />
            </div>
          </div>

          {/* The markets */}
          {isLoading ? (
            <div className="p-12 text-center text-stone-500 text-sm">Loading markets…</div>
          ) : shown.length === 0 ? (
            <div data-testid="markets-empty" className="bg-white rounded-2xl border border-stone-200 p-10 text-center">
              <Store size={32} className="mx-auto text-stone-300 mb-3" aria-hidden="true" />
              {query ? (
                <>
                  <h3 className="font-serif font-bold text-stone-900 text-base mb-1">
                    No markets match &ldquo;{searchQuery.trim()}&rdquo;
                  </h3>
                  <p className="text-sm text-stone-600 max-w-md mx-auto mb-4">
                    The search looks at each market's name, place and notes.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="inline-flex items-center px-4 py-2 min-h-[44px] rounded-xl text-xs font-semibold border border-stone-300 text-stone-800 hover:bg-stone-100 transition-colors cursor-pointer"
                  >
                    Clear search
                  </button>
                </>
              ) : (
                <>
                  <h3 className="font-serif font-bold text-stone-900 text-base mb-1">{emptyText.title}</h3>
                  <p className="text-sm text-stone-600 max-w-md mx-auto mb-4">{emptyText.text}</p>
                  {(filter === 'all' || filter === 'upcoming') && (
                    <button
                      type="button"
                      onClick={openAdd}
                      className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-xl text-xs font-semibold bg-[#1C1917] text-white hover:bg-[#7A5D33] transition-colors cursor-pointer"
                    >
                      <Plus size={14} aria-hidden="true" />
                      <span>Add a market</span>
                    </button>
                  )}
                </>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
              {shown.map((market) => {
                const timing = marketTiming(market, today);
                const site = marketWebsiteState(market, today);
                const totals = sales.forMarket(market);
                const place = market.venueAddress || market.location || '';
                const dates = formatStudioMarketDates(market, today);
                const times = formatStudioMarketTimes(market);
                const isAsking = deleteConfirmId === market.id;
                const isDeleting = deletingId === market.id;

                return (
                  <div
                    key={market.id}
                    data-testid={`market-card-${market.id}`}
                    className="bg-white rounded-2xl border border-stone-200 p-5 shadow-2xs flex flex-col"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <h3 className="font-serif font-bold text-stone-900 text-lg leading-tight break-words">
                          {market.name}
                        </h3>
                        <p className="flex items-center gap-1.5 text-stone-500 text-xs mt-1">
                          <MapPin size={13} className="text-[#7A5D33] shrink-0" aria-hidden="true" />
                          <span className="truncate" title={place || undefined}>
                            {place || 'No place yet'}
                          </span>
                        </p>
                      </div>
                      <span
                        data-testid={`market-when-${market.id}`}
                        className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold shrink-0 border ${WHEN_STYLE[timing]}`}
                      >
                        {WHEN_LABEL[timing]}
                      </span>
                    </div>

                    <ul className="space-y-1.5 mt-3 pt-3 border-t border-stone-100 text-xs text-stone-700">
                      <li className="flex items-center gap-2">
                        <Calendar size={13} className="text-stone-400 shrink-0" aria-hidden="true" />
                        <span>{dates || 'No date yet'}</span>
                      </li>
                      {times && (
                        <li className="flex items-center gap-2">
                          <Clock size={13} className="text-stone-400 shrink-0" aria-hidden="true" />
                          <span>{times}</span>
                        </li>
                      )}
                      {Number(market.boothFee) > 0 && (
                        <li className="flex items-center gap-2">
                          <DollarSign size={13} className="text-stone-400 shrink-0" aria-hidden="true" />
                          <span>Booth fee: {money(Number(market.boothFee))}</span>
                        </li>
                      )}
                      <li
                        data-testid={`market-site-${market.id}`}
                        className={`flex items-center gap-2 ${site === 'no-date' ? 'text-amber-800' : 'text-stone-600'}`}
                      >
                        {site === 'listed' ? (
                          <Globe size={13} className="text-emerald-700 shrink-0" aria-hidden="true" />
                        ) : (
                          <EyeOff size={13} className="text-stone-400 shrink-0" aria-hidden="true" />
                        )}
                        <span>{SITE_NOTE[site]}</span>
                      </li>
                    </ul>

                    {market.notes && <p className="text-xs text-stone-500 mt-3 line-clamp-2">{market.notes}</p>}

                    <div className="mt-auto pt-3">
                      <div className="bg-[#FAF8F5] rounded-xl p-2.5 flex items-center justify-between border border-stone-200/60 text-xs">
                        <div>
                          <span className="text-[11px] text-stone-500 block">Bags sold</span>
                          <span className="font-bold text-stone-900">{totals.bags}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-[11px] text-stone-500 block">Sales</span>
                          <span className="font-bold text-[#7A5D33]">{money(totals.revenue)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          data-testid={`market-edit-${market.id}`}
                          onClick={() => openChange(market)}
                          aria-label={`Change ${market.name}`}
                          title="Change this market"
                          className="w-10 h-10 inline-flex items-center justify-center text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer"
                        >
                          <Pencil size={16} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          data-testid={`market-delete-${market.id}`}
                          onClick={() => setDeleteConfirmId(market.id)}
                          aria-label={`Delete ${market.name}`}
                          title="Delete this market"
                          className="w-10 h-10 inline-flex items-center justify-center text-stone-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 size={16} aria-hidden="true" />
                        </button>
                      </div>

                      {onOpenPosWithMarket && (
                        <button
                          type="button"
                          data-testid={`market-open-register-${market.id}`}
                          onClick={() => onOpenPosWithMarket(market.id, market.name)}
                          className={`ml-auto inline-flex items-center px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                            timing === 'now'
                              ? 'bg-[#7A5D33] text-white hover:bg-[#1C1917] shadow-2xs'
                              : 'border border-stone-300 text-stone-800 hover:bg-stone-100'
                          }`}
                        >
                          Open the register
                        </button>
                      )}
                    </div>

                    {isAsking && (
                      <div className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs">
                        <p className="font-semibold text-rose-900">Delete &ldquo;{market.name}&rdquo;?</p>
                        <p className="text-rose-900/80 mt-1 mb-2.5">
                          It comes off this list and the website. Sales you rang up there stay in your orders.
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            data-testid={`market-confirm-delete-${market.id}`}
                            disabled={isDeleting}
                            onClick={() => deleteMarket(market)}
                            className="px-3 py-2 min-h-[40px] bg-rose-700 text-white rounded-lg font-semibold hover:bg-rose-800 cursor-pointer disabled:opacity-60"
                          >
                            {isDeleting ? 'Deleting…' : 'Delete market'}
                          </button>
                          <button
                            type="button"
                            data-testid={`market-keep-${market.id}`}
                            disabled={isDeleting}
                            onClick={() => setDeleteConfirmId(null)}
                            className="px-3 py-2 min-h-[40px] bg-white text-stone-700 border border-stone-200 rounded-lg hover:bg-stone-100 cursor-pointer disabled:opacity-60"
                          >
                            Keep
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Add or change a market */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="market-form-title"
        >
          <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-3 border-b border-stone-100 pb-3">
              <h3 id="market-form-title" className="font-serif font-bold text-xl text-stone-900">
                {editingMarket ? 'Change market' : 'Add a market'}
              </h3>
              <button
                type="button"
                data-testid="market-close"
                aria-label="Close"
                onClick={closeModal}
                className="w-10 h-10 inline-flex items-center justify-center text-stone-500 hover:text-stone-800 rounded-full hover:bg-stone-100 cursor-pointer"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={saveMarket} data-testid="market-form" className="space-y-4 text-sm font-sans">
              <div>
                <label htmlFor="market-name" className={LABEL}>
                  Market name
                </label>
                <input
                  id="market-name"
                  type="text"
                  data-testid="market-name-input"
                  required
                  autoFocus={!editingMarket}
                  placeholder="e.g. Quarterly Market, Gay Bingo, Oak Lawn Pop-Up"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className={FIELD}
                />
              </div>

              <div>
                <label htmlFor="market-place" className={LABEL}>
                  Place or address
                </label>
                <input
                  id="market-place"
                  type="text"
                  data-testid="market-place-input"
                  placeholder="e.g. Quarterly Coffee, S4 Rose Room, The Dallas Eagle"
                  value={form.place}
                  onChange={(e) => setForm({ ...form, place: e.target.value })}
                  className={FIELD}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="market-start-date" className={LABEL}>
                    Start date
                  </label>
                  <input
                    id="market-start-date"
                    type="date"
                    data-testid="market-start-date"
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                    className={FIELD}
                  />
                </div>
                <div>
                  <label htmlFor="market-end-date" className={LABEL}>
                    End date (if more than one day)
                  </label>
                  <input
                    id="market-end-date"
                    type="date"
                    data-testid="market-end-date"
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    className={FIELD}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="market-start-time" className={LABEL}>
                    Start time
                  </label>
                  <input
                    id="market-start-time"
                    type="text"
                    data-testid="market-start-time"
                    placeholder="e.g. 10:00 AM"
                    value={form.startTime}
                    onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                    className={FIELD}
                  />
                </div>
                <div>
                  <label htmlFor="market-end-time" className={LABEL}>
                    End time
                  </label>
                  <input
                    id="market-end-time"
                    type="text"
                    data-testid="market-end-time"
                    placeholder="e.g. 4:00 PM"
                    value={form.endTime}
                    onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                    className={FIELD}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="market-fee" className={LABEL}>
                  Booth fee ($)
                </label>
                <input
                  id="market-fee"
                  type="number"
                  inputMode="decimal"
                  data-testid="market-fee-input"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={form.boothFee}
                  onChange={(e) => setForm({ ...form, boothFee: e.target.value })}
                  className={`${FIELD} sm:max-w-[12rem]`}
                />
              </div>

              <div>
                <label htmlFor="market-notes" className={LABEL}>
                  Notes
                </label>
                <textarea
                  id="market-notes"
                  rows={2}
                  data-testid="market-notes-input"
                  placeholder="e.g. 10x10 space, one table, bring the card reader and banner"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className={FIELD}
                />
              </div>

              <label className="flex items-start gap-3 p-3 rounded-xl bg-stone-50 border border-stone-200 cursor-pointer">
                <input
                  type="checkbox"
                  data-testid="market-show-on-site"
                  checked={form.showOnSite}
                  onChange={(e) => setForm({ ...form, showOnSite: e.target.checked })}
                  className="mt-0.5 h-5 w-5 accent-[#7A5D33]"
                />
                <span className="text-stone-700">
                  <span className="font-semibold block">Show on the website</span>
                  <span className="text-xs text-stone-500">
                    Listed on hookandchain.co/find-us with its name, place, dates and times, once it has a date and
                    until its last day. Booth fees and notes stay private. A change can take up to 10 minutes to show
                    there.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-3 p-3 rounded-xl bg-stone-50 border border-stone-200 cursor-pointer">
                <input
                  type="checkbox"
                  data-testid="market-over"
                  checked={form.isOver}
                  onChange={(e) => setForm({ ...form, isOver: e.target.checked })}
                  className="mt-0.5 h-5 w-5 accent-[#7A5D33]"
                />
                <span className="text-stone-700">
                  <span className="font-semibold block">This market is over or was cancelled</span>
                  <span className="text-xs text-stone-500">
                    A market moves to Past by itself the day after its last day. Tick this to end one early: it moves
                    to Past and comes off the website.
                  </span>
                </span>
              </label>

              <div className="pt-3 border-t border-stone-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  data-testid="market-cancel"
                  onClick={closeModal}
                  disabled={isSaving}
                  className="px-4 py-2 min-h-[44px] border border-stone-200 rounded-xl text-stone-700 hover:bg-stone-100 cursor-pointer disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  data-testid="market-save"
                  disabled={isSaving}
                  className="px-5 py-2 min-h-[44px] bg-[#1C1917] hover:bg-[#7A5D33] text-white rounded-xl font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isSaving ? 'Saving…' : editingMarket ? 'Save changes' : 'Add market'}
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
