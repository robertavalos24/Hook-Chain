import React, { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  Trash2,
  Edit2,
  Search,
  Filter,
  Download,
  RefreshCw,
  Gift,
  Receipt,
  X,
  TrendingUp,
  DollarSign,
  Package,
  RotateCcw,
  User,
  Layers,
  Tag,
  Heart,
  AlertTriangle,
  Check,
  Sparkles,
  MoreHorizontal
} from 'lucide-react';
import {
  BookkeepingRecord,
  db,
  doc,
  deleteDoc,
  updateDoc,
  deleteFirestoreBookkeepingRecord,
  updateFirestoreBookkeepingRecord,
  clearAllFirestoreExpenses,
  updateFirestoreOrder,
  isReadyMadeBag
} from '../lib/firebase';
import { normalizeOrderPayments } from '../lib/orderPayments';

export interface UnifiedLedgerItem {
  id: string;
  date: string;
  eventName: string;
  customerName?: string;
  itemName: string;
  description?: string;
  quantity: number;
  amount: number;
  retailValue: number;
  category: 'donation' | 'expense' | 'cogs' | 'sale' | 'market';
  type: string;
  receiptStatus: string;
  notes?: string;
  sourceType: 'manual' | 'order' | 'order_cogs' | 'material';
  rawRecord?: BookkeepingRecord;
  orderCogs?: number;
  marginPercent?: number;
}

interface BookkeepingLedgerProps {
  records: BookkeepingRecord[];
  orders?: any[];
  materials?: any[];
  recipes?: any[];
  onDeleteRecord: (id: string, description?: string) => Promise<void> | void;
  onAddRecord: (entry: Partial<BookkeepingRecord>) => Promise<void>;
  onUpdateRecord?: (id: string, updates: Partial<BookkeepingRecord>) => Promise<void> | void;
  onReopenOrder?: (orderId: string) => Promise<void> | void;
  onRefresh?: () => void;
  showToast: (msg: string) => void;
}

// Dallas Atelier Production COGS calculation engine
export function calculateOrderProductionCogs(order: any, recipes: any[] = []): { cogs: number; breakdown: string } {
  // 1. Check for explicitly entered real materials cost on the order first
  if (
    order?.actualMaterialsCost !== undefined &&
    order?.actualMaterialsCost !== null &&
    order?.actualMaterialsCost !== '' &&
    Number.isFinite(Number(order.actualMaterialsCost)) &&
    Number(order.actualMaterialsCost) >= 0
  ) {
    const realAmt = Number(order.actualMaterialsCost);
    return { cogs: realAmt, breakdown: `Entered real materials cost: $${realAmt.toFixed(2)}` };
  }

  // 2. Check for recorded direct materials cost on order
  if (Number(order?.totalCOGS || order?.materialsCost || order?.cogs || 0) > 0) {
    const directAmt = Number(order.totalCOGS || order.materialsCost || order.cogs);
    return { cogs: directAmt, breakdown: `Recorded direct material cost: $${directAmt.toFixed(2)}` };
  }

  const bag = String(order?.bagName || order?.recipeName || order?.model || '').toLowerCase();
  const rawPrice = Number(order?.total || order?.customPrice || order?.totalAmount || order?.totalPrice || order?.retailPrice || 0) || 0;

  // 3. Check matched master recipe in state
  const matched = (recipes || []).find((r: any) => {
    const rName = String(r?.name || r?.bagName || '').toLowerCase();
    return rName && (bag.includes(rName) || rName.includes(bag));
  });

  if (matched && Number(matched.totalCOGS || 0) > 0) {
    return { cogs: Number(matched.totalCOGS), breakdown: `${matched.name} master recipe direct COGS` };
  }

  // 4. Dallas Slow-Fashion Atelier Benchmarks:
  // Chelsea: 2.8 skeins chunky yarn ($19.60) + $8.50 metal hardware (O-Rings, Snaps, Feet, Clasps)
  if (bag.includes('chelsea')) {
    return { cogs: 28.10, breakdown: 'Chelsea: 2.8 skeins yarn ($19.60) + hardware kit ($8.50)' };
  }
  // Sam Clutch: 1.8 skeins chunky yarn ($12.60) + $5.41 hardware (Magnetic Snaps, Swivel Clasp, O-Ring)
  if (bag.includes('sam')) {
    return { cogs: 18.01, breakdown: 'Sam Clutch: 1.8 skeins yarn ($12.60) + hardware kit ($5.41)' };
  }
  // Ella B: 2.0 skeins chunky yarn ($14.00) + $6.00 hardware (Gold D-Rings)
  if (bag.includes('ella')) {
    return { cogs: 20.00, breakdown: 'Ella B: 2.0 skeins yarn ($14.00) + hardware kit ($6.00)' };
  }

  // Bespoke commission material benchmark (25% default when real materials cost is left blank)
  if (rawPrice > 0) {
    const est = Number((rawPrice * 0.25).toFixed(2));
    return { cogs: est, breakdown: 'Bespoke direct materials (25% default estimate)' };
  }

  return { cogs: 0, breakdown: 'Zero direct materials' };
}

export function BookkeepingLedger({
  records,
  orders = [],
  materials = [],
  recipes = [],
  onDeleteRecord,
  onAddRecord,
  onUpdateRecord,
  onReopenOrder,
  onRefresh,
  showToast
}: BookkeepingLedgerProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'donation' | 'cogs' | 'expense' | 'sale' | 'market'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<BookkeepingRecord | null>(null);
  const [recordToDelete, setRecordToDelete] = useState<UnifiedLedgerItem | BookkeepingRecord | null>(null);
  const [deletedRecordIds, setDeletedRecordIds] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem('hc_deleted_bookkeeping_ids');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return new Set(parsed.map(String));
      }
    } catch (_) {}
    return new Set();
  });
  const [isSaving, setIsSaving] = useState(false);
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);
  const [isClearExpensesModalOpen, setIsClearExpensesModalOpen] = useState(false);
  const [isPurgingExpenses, setIsPurgingExpenses] = useState(false);

  // Add Form State
  const [formState, setFormState] = useState({
    date: new Date().toISOString().split('T')[0],
    eventName: '',
    customerName: '',
    itemName: '',
    quantity: 1,
    amount: 0,
    retailValue: 0,
    category: 'expense' as 'donation' | 'expense' | 'cogs' | 'sale' | 'market',
    description: '',
    receiptStatus: 'Completed',
    notes: '',
    selectedBagId: '',
    bagStock: undefined as number | undefined,
    isCustomBag: false
  });

  const [readyMadeSearch, setReadyMadeSearch] = useState('');
  const [readyMadeAvailabilityFilter, setReadyMadeAvailabilityFilter] = useState<'in-stock' | 'all'>('in-stock');

  // Extract real ready-made bags from studio inventory, sorting in-stock pieces first
  const readyMadeBags = useMemo(() => {
    const bags = (materials || []).filter(isReadyMadeBag);
    return [...bags].sort((a, b) => {
      const stockA = Number(a.stock ?? a.Current_Stock ?? 0);
      const stockB = Number(b.stock ?? b.Current_Stock ?? 0);
      if (stockA > 0 && stockB <= 0) return -1;
      if (stockB > 0 && stockA <= 0) return 1;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
  }, [materials]);

  const inStockReadyMadeCount = useMemo(() => {
    return readyMadeBags.filter((b) => Number(b.stock ?? b.Current_Stock ?? 0) > 0).length;
  }, [readyMadeBags]);

  const filteredReadyMadeBags = useMemo(() => {
    let list = readyMadeBags;
    if (readyMadeAvailabilityFilter === 'in-stock') {
      const inStock = list.filter((b) => Number(b.stock ?? b.Current_Stock ?? 0) > 0);
      if (inStock.length > 0) {
        list = inStock;
      }
    }
    if (!readyMadeSearch.trim()) return list;
    const q = readyMadeSearch.toLowerCase().trim();
    return list.filter((b) => {
      const name = String(b.name || '').toLowerCase();
      const model = String(b.baseModel || b.model || '').toLowerCase();
      const color = String(b.color || b.yarnColor || b.yarnColorName || '').toLowerCase();
      return name.includes(q) || model.includes(q) || color.includes(q);
    });
  }, [readyMadeBags, readyMadeSearch, readyMadeAvailabilityFilter]);

  // Edit Form State (Directive 2: Event Name, Retail Value, Quantity)
  const [editForm, setEditForm] = useState({
    eventName: '',
    customerName: '',
    itemName: '',
    quantity: 1,
    retailValue: 0,
    date: '',
    notes: '',
    receiptStatus: 'Completed'
  });

  // Unified records synthesizing manual bookkeeping, real studio orders, and raw inventory COGS
  const unifiedRecords = useMemo<UnifiedLedgerItem[]>(() => {
    const list: UnifiedLedgerItem[] = [];
    const manualIds = new Set<string>();
    const manualOrderIds = new Set<string>();
    const manualSignatures = new Set<string>();

    // 1. Manual / Direct Bookkeeping Records (from Firestore `bookkeeping` and `expenses`)
    (records || []).forEach((b) => {
      if (!b?.id) return;
      if (b.orderId) manualOrderIds.add(b.orderId);
      if ((b as any).rawRecord?.orderId) manualOrderIds.add((b as any).rawRecord.orderId);

      // Deduplicate by transaction signature (timestamp & amount)
      if (b.createdAt) {
        const timeKey = String(b.createdAt).substring(0, 19);
        manualSignatures.add(`${timeKey}_${Number(b.retailValue || b.amount || 0)}`);
      }

      if (deletedRecordIds.has(b.id)) return;
      if (manualIds.has(b.id)) return;
      manualIds.add(b.id);

      const cat = String(b.category || b.type || '').toLowerCase();
      const type = String(b.type || '').toLowerCase();

      let normalizedCategory: 'donation' | 'expense' | 'cogs' | 'sale' | 'market' = 'expense';
      const eventLower = String(b.eventName || b.vendor || '').toLowerCase();
      const descLower = String(b.description || b.itemName || b.notes || '').toLowerCase();
      const notesLower = String(b.notes || '').toLowerCase();
      const isDonation =
        cat.includes('donation') ||
        type.includes('donation') ||
        eventLower.includes('donation') ||
        eventLower.includes('resource center') ||
        eventLower.includes('gay bingo') ||
        eventLower.includes('bingo') ||
        descLower.includes('donation') ||
        descLower.includes('two sam clutches') ||
        notesLower.includes('donation');

      if (isDonation) {
        normalizedCategory = 'donation';
      } else if (cat.includes('market') || type.includes('market')) {
        normalizedCategory = 'market';
      } else if (cat.includes('sale') || cat.includes('retail') || type.includes('sale')) {
        normalizedCategory = 'sale';
      } else if (
        cat === 'cogs' ||
        cat.includes('raw material') ||
        b.sourceType === 'material' ||
        type.includes('cogs')
      ) {
        normalizedCategory = 'cogs';
      } else {
        normalizedCategory = 'expense';
      }

      const amt = Number(b.retailValue ?? b.amount ?? b.totalBill ?? 0);
      let resolvedQty = Number(b.quantity) || 1;
      if (descLower.includes('two sam clutches') || descLower.includes('2x sam clutch')) {
        resolvedQty = Math.max(resolvedQty, 2);
      }

      list.push({
        id: b.id,
        date: b.date || (b.createdAt ? b.createdAt.split('T')[0] : '—'),
        eventName: b.eventName || b.vendor || (normalizedCategory === 'donation' ? 'Resource Center Dallas' : normalizedCategory === 'cogs' ? 'Raw Materials Supply' : 'Atelier Overhead'),
        customerName: b.customerName || (b as any).clientName || b.vendor || '',
        itemName: b.itemName || (descLower.includes('two sam clutches') ? 'Two Sam Clutches' : b.description) || (normalizedCategory === 'donation' ? 'Sam Clutch' : normalizedCategory === 'cogs' ? 'Material Supply Batch' : 'Studio Expense'),
        description: b.description || b.notes || (b.vendor ? `Vendor: ${b.vendor}` : ''),
        quantity: resolvedQty,
        amount: amt,
        retailValue: amt,
        category: normalizedCategory,
        type: b.type || normalizedCategory,
        receiptStatus: b.receiptStatus || 'Completed',
        notes: b.notes || '',
        sourceType: 'manual',
        rawRecord: b
      });
    });

    // Model lookup dictionary for legacy ID resolution
    const modelLookup: Record<string, string> = {
      'r1789075804432': 'Sam Clutch',
      'rec-sam-clutch-master': 'Sam Clutch',
      'r1787629928760': 'Chelsea',
      'r1787630005249': 'Chelsea Double',
      'r1787639130670': 'Chelsea Mini',
      'recipe-custom-1789791904605': 'Ella B',
      'r1787629292060': 'Chelsea',
      'r1787630717232': 'Chelsea',
      'r1787629183219': 'Chelsea',
      'r1787629226507': 'Chelsea Mini',
      'r1787632058688': 'Sam Clutch'
    };

    // 2. Real Studio Orders (Completed & Active Orders from orders queue, including Donated pieces)
    (orders || []).forEach((order) => {
      const orderId = String(order.id || order.orderId || '');
      if (!orderId || manualIds.has(orderId) || manualOrderIds.has(orderId)) return;

      // Check if this order was already recorded by a paired bookkeeping document created in the same transaction
      if (order.createdAt) {
        const orderTimeKey = String(order.createdAt).substring(0, 19);
        const orderAmt = Number(order.retailValue) || Number(order.totalPrice) || 0;
        const sigKey = `${orderTimeKey}_${orderAmt}`;
        if (manualSignatures.has(sigKey) || deletedRecordIds.has(`sig:${sigKey}`)) {
          return;
        }
      }

      const notesLower = String(order.notes || '').toLowerCase();
      const customerLower = String(order.customerName || '').toLowerCase();
      const statusLower = String(order.status || '').toLowerCase();
      const typeLower = String(order.orderType || order.tenderType || '').toLowerCase();
      const isDonationOrder =
        statusLower.includes('donat') ||
        typeLower.includes('donation') ||
        notesLower.includes('tender: donation') ||
        notesLower.includes('[tax write-off donation]') ||
        notesLower.includes('charitable bag donation') ||
        notesLower.includes('donation') ||
        customerLower.includes('(donation)') ||
        order.customerContact === 'Donation';

      const isMarketPOS = order.origin === 'Market_POS' || Boolean(order.marketName) || Boolean(order.marketId);
      const category: 'donation' | 'market' | 'sale' = isDonationOrder ? 'donation' : (isMarketPOS ? 'market' : 'sale');
      const type = isDonationOrder ? 'charitable_donation' : (isMarketPOS ? 'market_sale' : 'bespoke_sale');

      const fmvMatch = notesLower.match(/fmv:\s*\$?([0-9.]+)/i);
      const parsedFmv = fmvMatch ? parseFloat(fmvMatch[1]) : undefined;
      const normPayment = normalizeOrderPayments(order);
      const rawPrice = isDonationOrder
        ? (Number(order.retailValue) || parsedFmv || normPayment.total || 80)
        : (normPayment.total ||
           Number(order.customPrice) ||
           Number(order.totalAmount) ||
           Number(order.totalPrice) ||
           Number(order.retailPrice) ||
           0);

      const itemsCount = Array.isArray(order.items) && order.items.length > 0
        ? order.items.reduce((sum: number, it: any) => sum + (Number(it.quantity) || 1), 0)
        : 1;

      // Silhouette and colorway resolution
      let resolvedModel = order.bagName || order.recipeName || '';
      if (!resolvedModel || /^r\d+|^m\d+/.test(resolvedModel)) {
        const rid = order.recipeId || order.model || '';
        resolvedModel = modelLookup[rid] || (recipes || []).find((r) => r.id === rid)?.name || '';
      }
      if (!resolvedModel && isDonationOrder) {
        const pieceMatch = String(order.notes || '').match(/(?:Piece|Item):\s*([^\n(]+)/i);
        if (pieceMatch && pieceMatch[1].trim()) {
          resolvedModel = pieceMatch[1].trim();
        } else {
          resolvedModel = 'Sam Clutch';
        }
      }
      if (!resolvedModel) {
        resolvedModel = 'Handcrafted Bespoke Bag';
      }

      const colorVariant =
        order.yarnColorName &&
        order.yarnColorName !== 'Donation' &&
        order.yarnColorName !== 'As Sold at Market'
          ? ` - ${order.yarnColorName}`
          : '';

      const itemsDesc = Array.isArray(order.items) && order.items.length > 0
        ? order.items.map((it: any) => `${it.quantity || 1}x ${it.name}`).join(', ')
        : (isDonationOrder && resolvedModel.includes(' - ') ? resolvedModel : `${resolvedModel}${colorVariant}`);

      let eventName = 'Dallas Atelier Market';
      if (isDonationOrder) {
        eventName = order.eventName || order.customerName || 'Resource Center Dallas';
        const eventMatch = String(order.notes || '').match(/Event:\s*([^.\n]+)/i);
        if (eventMatch && eventMatch[1].trim()) {
          eventName = eventMatch[1].trim();
        }
      } else if (isMarketPOS) {
        eventName = order.marketName || 'Dallas Atelier Market';
      } else {
        eventName = order.deliveryMethod === 'pickup' ? 'Studio Commission (Pickup)' : 'Bespoke Client Commission';
      }

      const desc = isDonationOrder
        ? `Charitable Tax Write-Off: ${itemsDesc} to ${eventName} · FMV: $${rawPrice.toFixed(2)}`
        : isMarketPOS
        ? `In-Person POS Sale (${order.tenderType || 'CASH'})${order.customerName && order.customerName !== 'Walk-up Customer' ? ` · ${order.customerName}` : ''}`
        : `Client: ${order.customerName || 'Studio Client'}${order.variationName ? ` (${order.variationName})` : ''}${order.yarnColorName ? ` · Color: ${order.yarnColorName}` : ''}`;

      const { cogs: calculatedCogs, breakdown } = calculateOrderProductionCogs(order, recipes);
      const status = String(order.status || '').toLowerCase();
      const isCompleted =
        status.includes('completed') ||
        status.includes('paid') ||
        status.includes('shipped') ||
        status.includes('pickup') ||
        status.includes('donat');
      const marginPercent = !isDonationOrder && rawPrice > 0 && calculatedCogs > 0 ? ((rawPrice - calculatedCogs) / rawPrice) * 100 : undefined;

      // Add the Ledger Record (unless explicitly deleted from bookkeeping view)
      if (!deletedRecordIds.has(orderId)) {
        list.push({
          id: orderId,
          date: order.createdAt ? order.createdAt.split('T')[0] : (order.date || '—'),
          eventName,
          customerName: isDonationOrder ? (order.customerName || eventName) : (order.customerName || (order as any).clientName || (order as any).customer || ''),
          itemName: itemsDesc,
          description: desc,
          quantity: itemsCount,
          amount: rawPrice,
          retailValue: rawPrice,
          category,
          type,
          receiptStatus: isDonationOrder ? 'Completed' : (order.status || 'Paid & Complete'),
          notes: `Customer: ${order.customerName || 'Studio Client'}${order.customerEmail ? ` (${order.customerEmail})` : ''} · Order #${orderId}`,
          sourceType: 'order',
          orderCogs: isCompleted && !isDonationOrder ? calculatedCogs : undefined,
          marginPercent: isCompleted && !isDonationOrder ? marginPercent : undefined
        });
      }

      // If completed and has direct material consumption, add dedicated Production COGS entry (non-donations)
      if (isCompleted && !isDonationOrder && calculatedCogs > 0 && !deletedRecordIds.has(`cogs_${orderId}`)) {
        list.push({
          id: `cogs_${orderId}`,
          date: order.createdAt ? order.createdAt.split('T')[0] : (order.date || '—'),
          eventName: `${order.customerName || 'Studio Client'} (${order.bagName || order.recipeName || 'Bespoke Piece'})`,
          customerName: order.customerName || '',
          itemName: `${order.bagName || order.recipeName || 'Bag'} Direct Production Materials`,
          description: `${breakdown} (Order #${orderId})`,
          quantity: itemsCount,
          amount: calculatedCogs,
          retailValue: calculatedCogs,
          category: 'cogs',
          type: 'production_cogs',
          receiptStatus: 'Consumed in Production',
          notes: `Direct materials consumed for Order #${orderId} (${order.customerName || 'Client'})`,
          sourceType: 'order_cogs',
          orderCogs: calculatedCogs
        });
      }
    });

    // Sort descending by date
    list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return list;
  }, [records, orders, recipes, deletedRecordIds]);

  // Tab Badge Counts
  const tabCounts = useMemo(() => {
    let donation = 0;
    let expense = 0;
    let cogs = 0;
    let sale = 0;
    let market = 0;
    unifiedRecords.forEach((item) => {
      if (item.category === 'donation') donation++;
      else if (item.category === 'cogs') cogs++;
      else if (item.category === 'expense') expense++;
      else if (item.category === 'sale') sale++;
      else if (item.category === 'market') market++;
    });
    return { all: unifiedRecords.length, donation, expense, cogs, sale, market };
  }, [unifiedRecords]);

  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  const hasActiveBookkeepingFilters =
    categoryFilter !== 'all' ||
    typeFilter !== 'all' ||
    searchQuery.trim() !== '' ||
    dateFrom !== '' ||
    dateTo !== '';

  const clearBookkeepingFilters = () => {
    setCategoryFilter('all');
    setTypeFilter('all');
    setSearchQuery('');
    setDateFrom('');
    setDateTo('');
    setCurrentPage(1);
  };

  // Filtered Records with resilient field searching, type (income/expense), category, & date range segmentation
  const filteredRecords = useMemo(() => {
    return unifiedRecords.filter((b) => {
      if (deletedRecordIds.has(b.id)) return false;

      if (typeFilter === 'income') {
        if (b.category !== 'sale' && b.category !== 'market') return false;
      } else if (typeFilter === 'expense') {
        if (b.category !== 'expense' && b.category !== 'cogs' && b.category !== 'donation') return false;
      }

      if (categoryFilter !== 'all') {
        if (categoryFilter === 'donation') {
          if (b.category !== 'donation') return false;
        } else if (categoryFilter === 'cogs') {
          if (b.category !== 'cogs') return false;
        } else if (categoryFilter === 'expense') {
          if (b.category !== 'expense') return false;
        } else if (categoryFilter === 'sale') {
          if (b.category !== 'sale') return false;
        } else if (categoryFilter === 'market') {
          if (b.category !== 'market') return false;
        }
      }

      if (dateFrom || dateTo) {
        const isoDate = String(b.date || '').slice(0, 10);
        if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return false;
        if (dateFrom && isoDate < dateFrom) return false;
        if (dateTo && isoDate > dateTo) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchDesc = String(b.description || '').toLowerCase().includes(q);
        const matchItem = String(b.itemName || '').toLowerCase().includes(q);
        const matchEvent = String(b.eventName || '').toLowerCase().includes(q);
        const matchCustomer = String(b.customerName || '').toLowerCase().includes(q);
        const matchId = String(b.id || '').toLowerCase().includes(q);
        if (!matchDesc && !matchItem && !matchEvent && !matchId && !matchCustomer) return false;
      }
      return true;
    });
  }, [unifiedRecords, typeFilter, categoryFilter, dateFrom, dateTo, searchQuery, deletedRecordIds]);

  const BOOKKEEPING_PAGE_SIZE = 25;
  const [currentPage, setCurrentPage] = useState(1);
  const [openActionMenuKey, setOpenActionMenuKey] = useState<string | null>(null);

  useEffect(() => {
    setCurrentPage(1);
  }, [categoryFilter, typeFilter, dateFrom, dateTo, searchQuery]);

  useEffect(() => {
    if (!openActionMenuKey) return;
    const closeMenu = () => setOpenActionMenuKey(null);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, [openActionMenuKey]);

  const totalBookkeepingPages = Math.max(1, Math.ceil(filteredRecords.length / BOOKKEEPING_PAGE_SIZE));
  const safeBookkeepingPage = Math.min(currentPage, totalBookkeepingPages);
  const paginatedRecords = useMemo(() => {
    const startIdx = (safeBookkeepingPage - 1) * BOOKKEEPING_PAGE_SIZE;
    return filteredRecords.slice(startIdx, startIdx + BOOKKEEPING_PAGE_SIZE);
  }, [filteredRecords, safeBookkeepingPage]);

  // Financial Metrics computed from filteredRecords so totals reflect the active filters
  const stats = useMemo(() => {
    let totalDonationAmount = 0;
    let totalDonationCount = 0;
    let totalPieces = 0;
    let operatingExpenses = 0;
    let totalProductionCOGS = 0;
    let grossRevenue = 0;
    let completedOrdersCount = 0;

    filteredRecords.forEach((entry) => {
      if (deletedRecordIds.has(entry.id)) return;
      const amt = Number(entry.retailValue ?? entry.amount ?? 0);
      const qty = Number(entry.quantity ?? 1);

      if (entry.category === 'donation') {
        totalDonationAmount += amt;
        totalDonationCount += 1;
        totalPieces += qty;
      } else if (entry.category === 'cogs') {
        totalProductionCOGS += amt;
      } else if (entry.category === 'expense') {
        operatingExpenses += amt;
      } else if (entry.category === 'sale' || entry.category === 'market') {
        grossRevenue += amt;
        completedOrdersCount += 1;
      }
    });

    const totalCosts = totalProductionCOGS + operatingExpenses;
    const netProfit = grossRevenue - totalCosts;
    const grossMargin = grossRevenue > 0 ? ((grossRevenue - totalProductionCOGS) / grossRevenue) * 100 : 0;

    return {
      grossRevenue: Number(grossRevenue) || 0,
      productionCOGS: Number(totalProductionCOGS) || 0,
      operatingExpenses: Number(operatingExpenses) || 0,
      totalCosts: Number(totalCosts) || 0,
      netProfit: Number(netProfit) || 0,
      grossMargin: Number(grossMargin) || 0,
      totalDonationAmount: Number(totalDonationAmount) || 0,
      totalDonationCount: Number(totalDonationCount) || 0,
      totalPieces: Number(totalPieces) || 0,
      completedOrdersCount: Number(completedOrdersCount) || 0,
      totalEntries: unifiedRecords.length,
      filteredEntries: filteredRecords.length
    };
  }, [filteredRecords, unifiedRecords.length, deletedRecordIds]);

  // Bookkeeping CRUD (Delete) - Executes DELETE /api/bookkeeping/:id using Firebase Admin SDK
  const performDeleteRecord = async (entry: UnifiedLedgerItem | BookkeepingRecord) => {
    const itemDesc = entry.itemName || entry.eventName || entry.description || 'this entry';
    setIsDeletingId(entry.id);

    try {
      // Delete record from its Firestore collection through DELETE /api/bookkeeping/:id (and client SDK if signed in as admin)
      await Promise.allSettled([
        deleteDoc(doc(db, 'bookkeeping', entry.id)),
        deleteDoc(doc(db, 'Bookkeeping', entry.id)),
        deleteDoc(doc(db, 'donations', entry.id)),
        deleteDoc(doc(db, 'Donations', entry.id)),
        deleteDoc(doc(db, 'expenses', entry.id)),
        deleteDoc(doc(db, 'Expenses', entry.id))
      ]);
      await deleteFirestoreBookkeepingRecord(entry.id);

      // Mark deleted in local set (including any paired timestamp signature so shadow rows stay excluded)
      setDeletedRecordIds((prev) => {
        const next = new Set(prev);
        next.add(entry.id);
        const raw: any = (entry as UnifiedLedgerItem).rawRecord || entry;
        if (raw?.createdAt) {
          const timeKey = String(raw.createdAt).substring(0, 19);
          const amt = Number(raw.retailValue || raw.amount || 0);
          next.add(`sig:${timeKey}_${amt}`);
        }
        try {
          localStorage.setItem('hc_deleted_bookkeeping_ids', JSON.stringify(Array.from(next)));
        } catch (_) {}
        return next;
      });

      if (onDeleteRecord) {
        await onDeleteRecord(entry.id, itemDesc);
      }
      if (onRefresh) {
        onRefresh();
      }

      setRecordToDelete(null);
      showToast(`Bookkeeping record "${itemDesc}" deleted.`);
    } catch (err: any) {
      console.error('Failed to delete bookkeeping record:', err);
      showToast(err?.message || 'Failed to delete bookkeeping record');
    } finally {
      setIsDeletingId(null);
    }
  };

  // Opens confirmation dialog: "Delete this record? This can't be undone."
  const handleDeleteRecord = (entry: UnifiedLedgerItem) => {
    setRecordToDelete(entry);
  };

  // Directive: Purge All Operating Expenses to start fresh
  const handlePurgeAllExpenses = async () => {
    setIsPurgingExpenses(true);
    try {
      await clearAllFirestoreExpenses();
      showToast('🧹 All operating expenses purged. Operating overhead reset to $0.00.');
      setIsClearExpensesModalOpen(false);
      if (onRefresh) onRefresh();
    } catch (err: any) {
      console.error('Failed to purge expenses:', err);
      showToast(`Failed to purge expenses: ${err?.message || 'Error'}`);
    } finally {
      setIsPurgingExpenses(false);
    }
  };

  // Directive 2: Bookkeeping CRUD (Edit) modal trigger
  const handleOpenEditModal = (entry: BookkeepingRecord) => {
    setEditingRecord(entry);
    setEditForm({
      eventName: entry.eventName || '',
      customerName: entry.customerName || (entry as any).clientName || '',
      itemName: entry.itemName || '',
      quantity: Number(entry.quantity) || 1,
      retailValue: Number(entry.retailValue) || Number(entry.amount) || 0,
      date: entry.date || (entry.createdAt ? entry.createdAt.split('T')[0] : new Date().toISOString().split('T')[0]),
      notes: entry.notes || '',
      receiptStatus: entry.receiptStatus || 'Completed'
    });
    setIsEditModalOpen(true);
  };

  // Directive 2: Save Edit via direct updateDoc in Firestore
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    setIsSaving(true);

    try {
      const sanitizedRetail = Number(editForm.retailValue) || 0;
      const sanitizedQty = Number(editForm.quantity) || 1;
      const sanitizedEvent = editForm.eventName.trim() || 'General Entry';
      const sanitizedItem = editForm.itemName.trim() || editingRecord.itemName || 'Artisan Goods';
      const sanitizedCustomer = editForm.customerName.trim();

      const updates: Partial<BookkeepingRecord> = {
        eventName: sanitizedEvent,
        customerName: sanitizedCustomer,
        itemName: sanitizedItem,
        retailValue: sanitizedRetail,
        amount: sanitizedRetail,
        totalBill: sanitizedRetail,
        quantity: sanitizedQty,
        date: editForm.date || editingRecord.date,
        notes: editForm.notes.trim(),
        receiptStatus: editForm.receiptStatus || 'Completed',
        description: `Updated: ${sanitizedQty}x ${sanitizedItem} (${sanitizedEvent}${sanitizedCustomer ? ` · ${sanitizedCustomer}` : ''})`,
        updatedAt: new Date().toISOString()
      };

      // 1. Direct updateDoc against Firestore Bookkeeping collection
      const docRef = doc(db, 'bookkeeping', editingRecord.id);
      await updateDoc(docRef, updates).catch(async () => {
        // Also attempt uppercase Bookkeeping path in case legacy doc was located there
        const docRefUpper = doc(db, 'Bookkeeping', editingRecord.id);
        await updateDoc(docRefUpper, updates).catch(() => {});
      });

      // 2. Synchronize via helper and parent handler
      await updateFirestoreBookkeepingRecord(editingRecord.id, updates).catch(() => {});
      if (onUpdateRecord) {
        await onUpdateRecord(editingRecord.id, updates);
      }

      showToast(`✅ Record for "${sanitizedEvent}" successfully updated in Firestore.`);
      setIsEditModalOpen(false);
      setEditingRecord(null);
    } catch (err: any) {
      console.error('Failed to update bookkeeping record in Firestore:', err);
      showToast(`⚠️ Error updating record: ${err?.message || 'Error'}`);
    } finally {
      setIsSaving(false);
    }
  };

  // CSV Export for CPA / Schedule C tax filings
  const handleExportCSV = () => {
    if (unifiedRecords.length === 0 && records.length === 0) {
      showToast('No bookkeeping records available to export.');
      return;
    }
    const headers = ['Date', 'Category', 'Event/Beneficiary', 'Customer/Client', 'Item Name', 'Quantity', 'Amount', 'Retail Value', 'Description', 'Receipt Status', 'Notes', 'Ref ID'];
    const exportData = unifiedRecords.length > 0 ? unifiedRecords : (records as any[]);
    const rows = exportData.map((b) => [
      `"${b.date || ''}"`,
      `"${b.category || b.type || ''}"`,
      `"${(b.eventName || '').replace(/"/g, '""')}"`,
      `"${(b.customerName || '').replace(/"/g, '""')}"`,
      `"${(b.itemName || '').replace(/"/g, '""')}"`,
      Number(b.quantity) || 1,
      (Number(b.amount) || 0).toFixed(2),
      (Number(b.retailValue) || 0).toFixed(2),
      `"${(b.description || '').replace(/"/g, '""')}"`,
      `"${b.receiptStatus || 'Completed'}"`,
      `"${(b.notes || '').replace(/"/g, '""')}"`,
      `"${b.id}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `hook-and-chain-bookkeeping-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Bookkeeping ledger exported to CSV for tax & CPA filing.');
  };

  const handleAddFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const sanitizedAmt = Number(formState.amount) || Number(formState.retailValue) || 0;
      const sanitizedQty = Number(formState.quantity) || 1;
      const sanitizedCustomer = formState.customerName.trim();

      await onAddRecord({
        date: formState.date || new Date().toISOString().split('T')[0],
        eventName: formState.eventName.trim() || 'General Entry',
        customerName: sanitizedCustomer,
        itemName: formState.itemName.trim() || 'Artisan Goods',
        quantity: sanitizedQty,
        amount: sanitizedAmt,
        retailValue: sanitizedAmt,
        totalBill: sanitizedAmt,
        category: formState.category,
        type: formState.category,
        selectedBagId: formState.selectedBagId || undefined,
        description:
          formState.description.trim() ||
          `${formState.category.toUpperCase()}: ${sanitizedQty}x ${formState.itemName} (${formState.eventName || 'Dallas 75219'}${sanitizedCustomer ? ` · ${sanitizedCustomer}` : ''})`,
        receiptStatus: formState.receiptStatus || 'Completed',
        notes: formState.notes.trim()
      });

      setIsAddModalOpen(false);
      setFormState({
        date: new Date().toISOString().split('T')[0],
        eventName: '',
        customerName: '',
        itemName: '',
        quantity: 1,
        amount: 0,
        retailValue: 0,
        category: 'donation',
        description: '',
        receiptStatus: 'Completed',
        notes: '',
        selectedBagId: '',
        bagStock: undefined,
        isCustomBag: false
      });
      setReadyMadeSearch('');
      showToast('Bookkeeping entry saved to Firestore single source of truth.');
    } catch (err: any) {
      console.error('Failed to add bookkeeping record:', err);
      showToast(`Error saving record: ${err?.message || 'Error'}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Primary Header Card */}
      <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200">
                Firestore Single Source of Truth
              </span>
              <span className="text-xs text-stone-400 font-mono">
                {stats.totalEntries} Total Records
              </span>
            </div>
            <h3 className="font-serif font-bold text-2xl text-[#1C1917]">
              Atelier Fiscal Bookkeeping &amp; Tax Ledger
            </h3>
            <p className="text-xs text-stone-500 mt-1 max-w-3xl">
              Official slow-fashion accounting register. Tracks charitable item donations with atomic inventory write-offs, bespoke commission revenue, raw material COGS deductions, and Dallas market receipts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
            {/* Clear All Operating Expenses Button */}
            <button
              onClick={() => setIsClearExpensesModalOpen(true)}
              className="px-3.5 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-800 rounded-xl text-xs font-mono font-semibold flex items-center gap-1.5 border border-rose-200 transition-colors shadow-2xs cursor-pointer"
              title="Purge all operating expenses to reset overhead and start fresh"
            >
              <Trash2 size={13} className="text-rose-600" />
              <span>Clear All Expenses</span>
            </button>

            {/* Contextual Log Button */}
            <button
              onClick={() => {
                if (categoryFilter === 'donation') {
                  const initialBag = readyMadeBags.find((b) => Number(b.stock ?? b.Current_Stock ?? 0) > 0) || readyMadeBags[0];
                  const initialPrice = initialBag ? Number(initialBag.retailPrice ?? initialBag.price ?? initialBag.salePrice ?? 0) : 0;
                  const initialStock = initialBag ? Number(initialBag.stock ?? initialBag.Current_Stock ?? 0) : undefined;
                  setFormState({
                    date: new Date().toISOString().split('T')[0],
                    eventName: 'Resource Center Dallas',
                    customerName: '',
                    itemName: initialBag ? initialBag.name : 'Sam Clutch',
                    quantity: 1,
                    amount: initialPrice,
                    retailValue: initialPrice,
                    category: 'donation',
                    description: initialBag ? `Donation: 1x ${initialBag.name} to Resource Center Dallas` : 'Charity bag donation write-off',
                    receiptStatus: 'Completed',
                    notes: 'Atelier slow-fashion charity benefit donation',
                    selectedBagId: initialBag ? initialBag.id : '',
                    bagStock: initialStock,
                    isCustomBag: false
                  });
                  setReadyMadeSearch('');
                } else if (categoryFilter === 'cogs') {
                  setFormState((prev) => ({ ...prev, category: 'cogs' }));
                } else {
                  setFormState((prev) => ({ ...prev, category: categoryFilter === 'all' ? 'expense' : (categoryFilter as any) }));
                }
                setIsAddModalOpen(true);
              }}
              className="px-4 py-2.5 bg-[#1C1917] hover:bg-[#008080] text-white rounded-xl text-xs font-mono font-semibold flex items-center gap-2 transition-colors shadow-2xs cursor-pointer"
            >
              {categoryFilter === 'donation' ? (
                <>
                  <Heart size={14} className="text-amber-300" />
                  <span>Log Bag Donation</span>
                </>
              ) : (
                <>
                  <Plus size={14} />
                  <span>Log Manual Entry</span>
                </>
              )}
            </button>

            <button
              onClick={handleExportCSV}
              className="px-3.5 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-mono font-semibold flex items-center gap-2 border border-stone-200 transition-colors shadow-2xs cursor-pointer"
              title="Export complete fiscal ledger as CSV for Schedule C CPA filing"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>

            {onRefresh && (
              <button
                onClick={onRefresh}
                className="p-2.5 text-stone-500 hover:text-stone-900 bg-stone-50 hover:bg-stone-100 rounded-xl border border-stone-200 transition-colors cursor-pointer"
                title="Refresh Ledger"
              >
                <RefreshCw size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Clear Label for Filtered vs All-Time Bookkeeping Totals */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2">
            <span
              data-testid="bookkeeping-totals-scope-label"
              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold uppercase tracking-wider border ${
                hasActiveBookkeepingFilters
                  ? 'bg-teal-50 text-[#008080] border-teal-200'
                  : 'bg-stone-100 text-stone-700 border-stone-200'
              }`}
            >
              {hasActiveBookkeepingFilters
                ? `Filtered Totals (${filteredRecords.length} of ${unifiedRecords.length} records)`
                : `All Records Totals (${unifiedRecords.length} records)`}
            </span>
          </div>
          {hasActiveBookkeepingFilters && (
            <button
              type="button"
              data-testid="bookkeeping-clear-filters-btn"
              onClick={clearBookkeepingFilters}
              className="px-3 py-1 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-xs font-medium text-stone-700 transition-colors cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>

        {/* Directive 4: Financial Metric Cards explicitly separating Production COGS from Operating Overhead */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 mb-6">
          {/* Card 1: Gross Revenue */}
          <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-900 font-bold block">
                Gross Revenue
              </span>
              <DollarSign size={14} className="text-emerald-700" />
            </div>
            <div data-testid="bookkeeping-total-revenue" className="text-2xl font-serif font-bold text-emerald-950 mt-1">
              ${stats.grossRevenue.toFixed(2)}
            </div>
            <span className="text-[11px] text-emerald-800/80 font-mono mt-1 block">
              {stats.completedOrdersCount} completed sales &amp; commissions
            </span>
          </div>

          {/* Card 2: Bag Production COGS */}
          <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-indigo-900 font-bold block">
                Production COGS
              </span>
              <Layers size={14} className="text-indigo-700" />
            </div>
            <div data-testid="bookkeeping-total-cogs" className="text-2xl font-serif font-bold text-indigo-950 mt-1">
              ${stats.productionCOGS.toFixed(2)}
            </div>
            <span className="text-[11px] text-indigo-800/80 font-mono mt-1 block">
              Direct bag yarn &amp; hardware ({stats.grossMargin.toFixed(0)}% margin)
            </span>
          </div>

          {/* Card 3: Studio Operating Expenses */}
          <div className="p-4 rounded-xl bg-rose-50/70 border border-rose-200">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-rose-900 font-bold block">
                Operating Expenses
              </span>
              <Package size={14} className="text-rose-700" />
            </div>
            <div data-testid="bookkeeping-total-expenses" className="text-2xl font-serif font-bold text-rose-950 mt-1">
              ${stats.operatingExpenses.toFixed(2)}
            </div>
            <span className="text-[11px] text-rose-800/80 font-mono mt-1 block">
              Overhead, tools, utilities &amp; software
            </span>
          </div>

          {/* Card 4: Net Studio Profit */}
          <div className={`p-4 rounded-xl border ${stats.netProfit >= 0 ? 'bg-teal-50/70 border-teal-200' : 'bg-amber-50/70 border-amber-200'}`}>
            <div className="flex items-center justify-between">
              <span className={`text-[10px] font-mono uppercase tracking-wider font-bold block ${stats.netProfit >= 0 ? 'text-[#008080]' : 'text-amber-900'}`}>
                Net Studio Profit
              </span>
              <TrendingUp size={14} className={stats.netProfit >= 0 ? 'text-[#008080]' : 'text-amber-700'} />
            </div>
            <div data-testid="bookkeeping-total-net-profit" className={`text-2xl font-serif font-bold mt-1 ${stats.netProfit >= 0 ? 'text-teal-950' : 'text-amber-950'}`}>
              ${stats.netProfit.toFixed(2)}
            </div>
            <span className={`text-[11px] font-mono mt-1 block ${stats.netProfit >= 0 ? 'text-teal-800/80' : 'text-amber-800/80'}`}>
              Revenue minus (COGS + Expenses)
            </span>
          </div>

          {/* Card 5: Charitable Donations */}
          <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 sm:col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-amber-900 font-bold block">
                Charitable Donations
              </span>
              <Gift size={14} className="text-amber-700" />
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span data-testid="bookkeeping-total-donations" className="text-2xl font-serif font-bold text-amber-950">
                ${stats.totalDonationAmount.toFixed(2)}
              </span>
              <span className="text-xs font-mono font-semibold text-amber-800">
                ({stats.totalPieces} bags)
              </span>
            </div>
            <span className="text-[11px] text-amber-700/80 font-mono mt-1 block">
              {stats.totalDonationCount} registered community write-off(s)
            </span>
          </div>
        </div>

        {/* Filters & Search */}
        <div className="space-y-3 mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
            <div className="relative sm:col-span-2 lg:col-span-5">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                data-testid="bookkeeping-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search description, bag name, event, client..."
                className="w-full pl-9 pr-7 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs focus:outline-none focus:border-[#008080]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 text-xs cursor-pointer"
                >
                  &times;
                </button>
              )}
            </div>

            <div className="lg:col-span-3">
              <select
                data-testid="bookkeeping-type-filter-select"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | 'income' | 'expense')}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-700 focus:outline-none focus:border-[#008080] cursor-pointer"
              >
                <option value="all">All Types (Income &amp; Expense)</option>
                <option value="income">Income Only (Sales &amp; Markets)</option>
                <option value="expense">Expense / Write-Off Only (COGS, Overhead, Donations)</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 lg:col-span-2">
              <span className="text-[10px] font-mono uppercase text-stone-400 shrink-0">From</span>
              <input
                type="date"
                data-testid="bookkeeping-date-from-input"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-700 focus:outline-none focus:border-[#008080]"
              />
            </div>

            <div className="flex items-center gap-1.5 lg:col-span-2">
              <span className="text-[10px] font-mono uppercase text-stone-400 shrink-0">To</span>
              <input
                type="date"
                data-testid="bookkeeping-date-to-input"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-700 focus:outline-none focus:border-[#008080]"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              <Filter size={14} className="text-stone-400 shrink-0" />
              <div className="flex gap-1.5">
                {[
                  { id: 'all', label: `All Categories (${tabCounts.all})` },
                  { id: 'sale', label: `Sales & Orders (${tabCounts.sale})` },
                  { id: 'cogs', label: `Production COGS (${tabCounts.cogs})` },
                  { id: 'expense', label: `Operating Expenses (${tabCounts.expense})` },
                  { id: 'market', label: `Markets (${tabCounts.market})` },
                  { id: 'donation', label: `Donations (${tabCounts.donation})` }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategoryFilter(tab.id as any)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      categoryFilter === tab.id
                        ? 'bg-[#1C1917] text-white shadow-2xs font-semibold'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono text-stone-500 shrink-0">
              <span data-testid="bookkeeping-result-count">
                Showing <strong className="text-stone-900">{filteredRecords.length}</strong> of {unifiedRecords.length} records
              </span>
            </div>
          </div>
        </div>

        {/* Mobile Stacked Bookkeeping Cards (< md) */}
        <div className="md:hidden space-y-3 mb-4" data-testid="mobile-bookkeeping-card-list">
          {filteredRecords.length === 0 ? (
            <div className="p-6 text-center text-stone-400 font-serif bg-stone-50/60 rounded-2xl border border-stone-200">
              No bookkeeping records match the "{categoryFilter.toUpperCase()}" filter.
            </div>
          ) : (
            paginatedRecords.map((entry, idx) => {
              const cat = String(entry.category || entry.type || '').toLowerCase();
              const type = String(entry.type || '').toLowerCase();
              const isDonation = cat === 'donation' || type.includes('donation');
              const isExpense = cat === 'expense' || type.includes('cogs') || type.includes('expense');
              const displayValue = Number(entry.retailValue) || Number(entry.amount) || 0;
              const isDeleting = isDeletingId === entry.id;

              return (
                <div
                  key={`mob_${entry.sourceType}_${entry.id}_${idx}`}
                  className="p-4 rounded-2xl border border-stone-200 bg-[#FAF8F5]/70 space-y-2 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] text-stone-500">{entry.date}</span>
                      <div className="font-semibold text-stone-900">{entry.itemName}</div>
                      <div className="text-[11px] text-stone-600">{entry.customerName || entry.eventName}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className={`font-mono font-bold text-sm block ${
                        isDonation ? 'text-amber-900' : isExpense ? 'text-rose-700' : 'text-stone-900'
                      }`}>
                        ${displayValue.toFixed(2)}
                      </span>
                      <span className="text-[10px] font-mono uppercase text-stone-500">{entry.category}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-200/70">
                    {entry.sourceType === 'manual' && (
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(entry.rawRecord || (entry as any))}
                        className="min-h-[44px] px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-stone-700 font-mono text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <Edit2 size={13} />
                        <span>Edit</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => handleDeleteRecord(entry)}
                      className="min-h-[44px] px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-mono text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 size={13} />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Bookkeeping Table */}
        <div className="hidden md:block overflow-x-auto rounded-2xl border border-stone-200 bg-white">
          <table className="w-full min-w-[960px] text-left border-collapse">
            <thead>
              <tr className="border-b border-stone-200 text-[11px] font-mono uppercase tracking-wider text-stone-400 bg-stone-50/50">
                <th className="py-3 px-4 w-[105px] whitespace-nowrap">Date</th>
                <th className="py-3 px-4 min-w-[170px] max-w-[220px]">Event / Beneficiary / Client</th>
                <th className="py-3 px-4 w-[130px] whitespace-nowrap">Classification</th>
                <th className="py-3 px-4 min-w-[190px] max-w-[250px]">Item &amp; Description</th>
                <th className="py-3 px-4 w-[60px] text-center whitespace-nowrap">Qty</th>
                <th className="py-3 px-4 w-[130px] text-right whitespace-nowrap">Retail Value / Amount</th>
                <th className="py-3 px-4 w-[110px] text-center whitespace-nowrap">Status</th>
                <th className="py-3 px-4 w-[180px] text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-xs">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-stone-400 font-serif">
                    No bookkeeping records match the "{categoryFilter.toUpperCase()}" filter.
                    {unifiedRecords.length === 0 && (
                      <div className="mt-2 text-xs font-mono text-stone-500">
                        Atelier orders, raw inventory investments, and manual fiscal logs will appear here automatically.
                      </div>
                    )}
                  </td>
                </tr>
              ) : (
                paginatedRecords.map((entry, idx) => {
                  const cat = String(entry.category || entry.type || '').toLowerCase();
                  const type = String(entry.type || '').toLowerCase();
                  const isDonation = cat === 'donation' || type.includes('donation');
                  const isMarket = cat === 'market' || type.includes('market');
                  const isExpense = cat === 'expense' || type.includes('cogs') || type.includes('expense');
                  const isSale = cat === 'sale' || type.includes('sale') || type.includes('bespoke');
                  const isDeleting = isDeletingId === entry.id;

                  const displayValue = Number(entry.retailValue) || Number(entry.amount) || 0;
                  const displayQty = Number(entry.quantity) || 1;
                  const rowKey = `${entry.sourceType}_${entry.id}_${idx}`;
                  const isRowMenuOpen = openActionMenuKey === rowKey;

                  return (
                    <tr key={rowKey} className="hover:bg-stone-50/80 transition-colors">
                      <td className="py-3.5 px-4 whitespace-nowrap font-mono text-stone-700 font-medium">
                        {entry.date}
                      </td>
                      <td className="py-3.5 px-4 min-w-[170px] max-w-[220px] break-words">
                        {entry.customerName && entry.customerName.trim() && !isMarket && !isDonation ? (
                          <div>
                            <span className="font-semibold text-stone-900 block text-xs break-words">
                              {entry.customerName}
                            </span>
                            <span className="text-[11px] text-stone-500 font-mono block break-words mt-0.5">
                              {entry.eventName}
                            </span>
                          </div>
                        ) : (
                          <div>
                            <span className="font-semibold text-stone-900 block break-words">
                              {entry.eventName}
                            </span>
                            {entry.customerName && entry.customerName.trim() && entry.customerName.toLowerCase() !== 'walk-up customer' && entry.customerName.toLowerCase() !== 'walk-up patron' && (
                              <div className="text-[11px] font-medium text-stone-700 flex items-center gap-1 mt-0.5 flex-wrap">
                                <span className="text-[10px] uppercase font-mono tracking-wider text-stone-400">Client:</span>
                                <span className="text-[#008080] font-semibold break-words">{entry.customerName}</span>
                              </div>
                            )}
                          </div>
                        )}
                        {entry.id && (
                          <span className="text-[10px] text-stone-400 font-mono block mt-0.5 truncate max-w-[200px]" title={entry.id}>
                            Ref: {entry.id}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {isDonation ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-100 text-amber-900 border border-amber-300">
                            <Gift size={10} className="text-amber-700" />
                            Charitable Donation
                          </span>
                        ) : isMarket ? (
                          type.includes('fee') || type.includes('expense') ? (
                            <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-100 text-rose-900 border border-rose-200">
                              Market Space Fee
                            </span>
                          ) : (
                            <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-teal-100 text-[#008080] border border-teal-200">
                              Market POS Sale
                            </span>
                          )
                        ) : isSale ? (
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-100 text-emerald-900 border border-emerald-200">
                            Bespoke / Retail
                          </span>
                        ) : entry.category === 'cogs' || entry.sourceType === 'order_cogs' || type.includes('cogs') ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-50 text-indigo-900 border border-indigo-200">
                            <Layers size={10} className="text-indigo-600" />
                            Production COGS
                          </span>
                        ) : isExpense ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-50 text-rose-800 border border-rose-200">
                            <Tag size={10} className="text-rose-600" />
                            Operating Expense
                          </span>
                        ) : (
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-stone-100 text-stone-700 border border-stone-200">
                            {entry.category || 'Fiscal Entry'}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 min-w-[190px] max-w-[250px] break-words">
                        <div className="font-semibold text-stone-800 break-words">
                          {entry.itemName}
                        </div>
                        {entry.description && (
                          <p className="text-[11px] text-stone-500 mt-0.5 line-clamp-2 break-words" title={entry.description}>
                            {entry.description}
                          </p>
                        )}
                        {entry.orderCogs !== undefined && entry.orderCogs > 0 && entry.amount > 0 && (
                          <div className="flex items-center gap-1.5 mt-1 font-mono text-[10.5px] flex-wrap">
                            <span className="px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 border border-stone-200" title="Direct raw yarn & hardware cost">
                              COGS: ${entry.orderCogs.toFixed(2)}
                            </span>
                            {entry.marginPercent !== undefined && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold" title="Bag gross margin">
                                {entry.marginPercent.toFixed(0)}% Margin
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono font-bold text-stone-700 whitespace-nowrap">
                        {displayQty}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <span className={`font-mono font-bold text-sm ${
                          isDonation
                            ? 'text-amber-900'
                            : entry.category === 'cogs'
                            ? 'text-indigo-900'
                            : isExpense
                            ? 'text-rose-700'
                            : 'text-stone-900'
                        }`}>
                          ${displayValue.toFixed(2)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span className={`inline-block px-2 py-0.5 text-[9.5px] font-mono rounded uppercase font-bold ${
                          entry.receiptStatus === 'In Stock'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : entry.receiptStatus === 'Completed' || entry.receiptStatus === 'Paid & Complete'
                            ? 'bg-stone-100 text-stone-700'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}>
                          {entry.receiptStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="relative inline-flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            data-testid={`bookkeeping-delete-btn-${entry.id}`}
                            onClick={() => handleDeleteRecord(entry)}
                            disabled={isDeleting}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
                            title="Delete record"
                          >
                            <Trash2 size={14} />
                          </button>

                          <button
                            type="button"
                            data-testid={`bookkeeping-row-menu-${entry.id}`}
                            onClick={() => setOpenActionMenuKey(isRowMenuOpen ? null : rowKey)}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-[#1C1917] hover:bg-stone-100 transition-colors cursor-pointer"
                            title="Row actions"
                          >
                            <MoreHorizontal size={16} />
                          </button>

                          {isRowMenuOpen && (
                            <div className="absolute right-0 top-9 w-48 bg-white rounded-xl border border-stone-200/90 shadow-lg py-1 z-30 text-left text-xs">
                              {entry.sourceType === 'manual' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionMenuKey(null);
                                    handleOpenEditModal(entry.rawRecord || (entry as any));
                                  }}
                                  className="w-full px-3.5 py-2 text-left text-stone-700 hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                                >
                                  <Edit2 size={13} className="text-stone-500" />
                                  <span>Edit record</span>
                                </button>
                              )}
                              {entry.sourceType === 'order' && onReopenOrder && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionMenuKey(null);
                                    onReopenOrder(entry.id);
                                  }}
                                  className="w-full px-3.5 py-2 text-left text-amber-900 hover:bg-amber-50 flex items-center gap-2 cursor-pointer"
                                >
                                  <RotateCcw size={13} className="text-amber-700" />
                                  <span>Work on Again</span>
                                </button>
                              )}
                              <button
                                type="button"
                                data-testid={`bookkeeping-menu-delete-${entry.id}`}
                                onClick={() => {
                                  setOpenActionMenuKey(null);
                                  handleDeleteRecord(entry);
                                }}
                                disabled={isDeleting}
                                className="w-full px-3.5 py-2 text-left text-rose-700 hover:bg-rose-50 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 size={13} className="text-rose-600" />
                                <span>{isDeleting ? 'Deleting...' : 'Delete'}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>

          {/* 25-Row Pagination Controls */}
          {filteredRecords.length > BOOKKEEPING_PAGE_SIZE && (
            <div className="px-4 py-3 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500 bg-stone-50/40">
              <span>
                Showing {(safeBookkeepingPage - 1) * BOOKKEEPING_PAGE_SIZE + 1}&ndash;
                {Math.min(safeBookkeepingPage * BOOKKEEPING_PAGE_SIZE, filteredRecords.length)} of {filteredRecords.length} records
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeBookkeepingPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-mono"
                >
                  Previous
                </button>
                <span className="font-mono text-stone-600 px-1">
                  Page {safeBookkeepingPage} of {totalBookkeepingPages}
                </span>
                <button
                  type="button"
                  disabled={safeBookkeepingPage >= totalBookkeepingPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalBookkeepingPages, p + 1))}
                  className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-mono"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Directive 2: MODAL FOR EDITING BOOKKEEPING RECORD (Event Name, Retail Value, Quantity) */}
      {isEditModalOpen && editingRecord && (
        <div className="fixed inset-0 z-[99999] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl shadow-2xl w-full max-w-lg p-6 space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-teal-50 text-[#008080] border border-teal-100">
                  <Edit2 size={16} />
                </div>
                <div>
                  <h3 className="font-serif font-bold text-lg text-stone-900">
                    Edit Bookkeeping Record
                  </h3>
                  <p className="text-[11px] text-stone-500 font-mono">
                    Firestore ID: {editingRecord.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsEditModalOpen(false);
                  setEditingRecord(null);
                }}
                className="text-stone-400 hover:text-stone-800 text-sm font-bold cursor-pointer p-1"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-bold">
                  Event Name / Beneficiary *
                </label>
                <input
                  type="text"
                  required
                  value={editForm.eventName}
                  onChange={(e) => setEditForm({ ...editForm, eventName: e.target.value })}
                  placeholder="e.g. Dallas LGBTQ+ Community Center, Dallas Farmers Market"
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080]"
                />
              </div>

              <div>
                <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-bold">
                  Client / Customer Name (for Sales / Commissions)
                </label>
                <input
                  type="text"
                  value={editForm.customerName}
                  onChange={(e) => setEditForm({ ...editForm, customerName: e.target.value })}
                  placeholder="e.g. Chelsea Tribble, Alfredo Ortiz"
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080]"
                />
              </div>

              <div>
                <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-bold">
                  Item Name / Handcrafted Piece *
                </label>
                <input
                  type="text"
                  required
                  value={editForm.itemName}
                  onChange={(e) => setEditForm({ ...editForm, itemName: e.target.value })}
                  placeholder="e.g. Sam Clutch - Sky Blue"
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-bold">
                    Retail Value / Amount ($) *
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    required
                    value={editForm.retailValue}
                    onChange={(e) => setEditForm({ ...editForm, retailValue: parseFloat(e.target.value) || 0 })}
                    placeholder="80.00"
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-mono font-bold focus:outline-none focus:border-[#008080]"
                  />
                </div>

                <div>
                  <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-bold">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={editForm.quantity}
                    onChange={(e) => setEditForm({ ...editForm, quantity: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-mono font-bold focus:outline-none focus:border-[#008080]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-bold">
                    Date
                  </label>
                  <input
                    type="date"
                    value={editForm.date}
                    onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080]"
                  />
                </div>

                <div>
                  <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-bold">
                    Status
                  </label>
                  <select
                    value={editForm.receiptStatus}
                    onChange={(e) => setEditForm({ ...editForm, receiptStatus: e.target.value })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080]"
                  >
                    <option value="Completed">Completed</option>
                    <option value="Pending">Pending</option>
                    <option value="Voided">Voided</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-bold">
                  Atelier Notes
                </label>
                <textarea
                  rows={2}
                  value={editForm.notes}
                  onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                  placeholder="Charity donation receipt, tax exemption deduction notes..."
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080]"
                />
              </div>

              <div className="sticky bottom-0 z-20 bg-white pt-3 pb-1 border-t border-stone-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setEditingRecord(null);
                  }}
                  className="min-h-[44px] px-4 py-2 border border-stone-200 rounded-xl text-stone-600 font-medium hover:bg-stone-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="min-h-[44px] px-5 py-2 bg-[#008080] hover:bg-[#006666] text-white rounded-xl font-medium transition-colors shadow-xs cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isSaving ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" />
                      <span>Saving to Firestore...</span>
                    </>
                  ) : (
                    <span>Save to Firestore</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD MANUAL FISCAL ENTRY */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-[99999] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl shadow-2xl w-full max-w-lg p-6 space-y-4 animate-fadeIn max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2">
                <div className={`p-1.5 rounded-lg border ${
                  formState.category === 'donation'
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : 'bg-teal-50 text-[#008080] border-teal-100'
                }`}>
                  {formState.category === 'donation' ? <Heart size={16} /> : <Receipt size={16} />}
                </div>
                <h3 className="font-serif font-bold text-lg text-stone-900">
                  {formState.category === 'donation' ? 'Log Charitable Bag Donation' : 'Log Fiscal / Bookkeeping Record'}
                </h3>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-stone-400 hover:text-stone-800 text-sm font-bold cursor-pointer p-1"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddFormSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-bold">
                    Classification *
                  </label>
                  <select
                    value={formState.category}
                    onChange={(e) => {
                      const newCat = e.target.value as any;
                      if (newCat === 'donation' && !formState.eventName) {
                        setFormState({
                          ...formState,
                          category: newCat,
                          eventName: 'Resource Center Dallas',
                          itemName: formState.itemName || 'Sam Clutch',
                          amount: formState.amount || 110,
                          retailValue: formState.retailValue || 110
                        });
                      } else {
                        setFormState({ ...formState, category: newCat });
                      }
                    }}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080]"
                  >
                    <option value="donation">Charitable Donation</option>
                    <option value="expense">Operating Expense (Utilities, Tools, Software, Overhead)</option>
                    <option value="cogs">Raw Material Restock / COGS (Yarn, Hardware)</option>
                    <option value="sale">Retail Bag Sale / Bespoke Commission</option>
                    <option value="market">Market Pop-up Sale or Fee</option>
                  </select>
                </div>

                <div>
                  <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-bold">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formState.date}
                    onChange={(e) => setFormState({ ...formState, date: e.target.value })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-mono focus:outline-none focus:border-[#008080]"
                  />
                </div>
              </div>

              {/* Charity Presets for Donation Category */}
              {formState.category === 'donation' && (
                <div className="space-y-1.5 p-3 rounded-xl bg-amber-50/60 border border-amber-200/80">
                  <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-amber-900 block">
                    Quick Beneficiary Presets
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Resource Center Dallas',
                      'Dallas Hope Charities',
                      'Oak Lawn Community Benefit',
                      'Pride in the Park Dallas'
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setFormState({ ...formState, eventName: preset })}
                        className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                          formState.eventName === preset
                            ? 'bg-amber-700 text-white font-semibold'
                            : 'bg-white text-stone-700 hover:bg-amber-100 border border-amber-200/70'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-bold">
                  {formState.category === 'donation' ? 'Charity / Beneficiary Organization *' : 'Event / Beneficiary / Vendor *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={formState.category === 'donation' ? 'e.g. Resource Center Dallas' : 'e.g. Dallas LGBTQ+ Community Center, Dallas Farmers Market'}
                  value={formState.eventName}
                  onChange={(e) => setFormState({ ...formState, eventName: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080]"
                />
              </div>

              {formState.category !== 'donation' && (
                <div>
                  <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-bold">
                    Client / Customer Name (for Sales / Commissions)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Chelsea Tribble, Alfredo Ortiz (optional)"
                    value={formState.customerName}
                    onChange={(e) => setFormState({ ...formState, customerName: e.target.value })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080]"
                  />
                </div>
              )}

              {/* Ready-Made Bag Selector for Charitable Donations */}
              {formState.category === 'donation' && (
                <div className="space-y-2 p-3.5 rounded-2xl bg-stone-50/80 border border-stone-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-mono uppercase tracking-wider font-bold text-stone-800 block">
                        Select Donated Bag from Ready-Made Catalog *
                      </span>
                      <span className="text-[10px] text-stone-500 font-mono">
                        {filteredReadyMadeBags.length} of {readyMadeBags.length} atelier silhouettes
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setFormState((prev) => ({
                          ...prev,
                          isCustomBag: !prev.isCustomBag,
                          selectedBagId: prev.isCustomBag ? (readyMadeBags[0]?.id || '') : '',
                          itemName: prev.isCustomBag ? (readyMadeBags[0]?.name || 'Sam Clutch') : ''
                        }));
                      }}
                      className={`text-[10px] font-mono font-medium px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                        formState.isCustomBag
                          ? 'bg-amber-100 text-amber-900 border-amber-300 font-semibold'
                          : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {formState.isCustomBag ? '← Back to Catalog' : '✏️ Custom / Uncataloged Piece'}
                    </button>
                  </div>

                  {!formState.isCustomBag ? (
                    <>
                      {/* In Stock vs All Toggle */}
                      <div className="flex items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setReadyMadeAvailabilityFilter('in-stock')}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-medium transition-colors cursor-pointer ${
                            readyMadeAvailabilityFilter === 'in-stock'
                              ? 'bg-emerald-800 text-white font-semibold shadow-2xs'
                              : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
                          }`}
                        >
                          In Stock &amp; Ready to Ship ({inStockReadyMadeCount})
                        </button>
                        <button
                          type="button"
                          onClick={() => setReadyMadeAvailabilityFilter('all')}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-medium transition-colors cursor-pointer ${
                            readyMadeAvailabilityFilter === 'all'
                              ? 'bg-stone-900 text-white font-semibold shadow-2xs'
                              : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
                          }`}
                        >
                          All Atelier Silhouettes ({readyMadeBags.length})
                        </button>
                      </div>

                      {/* Search Bar for Ready-Made Bags */}
                      <div className="relative">
                        <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                        <input
                          type="text"
                          value={readyMadeSearch}
                          onChange={(e) => setReadyMadeSearch(e.target.value)}
                          placeholder="Search ready-made bags by model, color, or title..."
                          className="w-full pl-8 pr-7 py-1.5 bg-white border border-stone-200 rounded-xl text-xs focus:outline-none focus:border-[#008080]"
                        />
                        {readyMadeSearch && (
                          <button
                            type="button"
                            onClick={() => setReadyMadeSearch('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 text-xs font-bold"
                          >
                            &times;
                          </button>
                        )}
                      </div>

                      {/* Scrollable Visual Bag List */}
                      <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1 divide-y divide-stone-100">
                        {filteredReadyMadeBags.length === 0 ? (
                          <div className="p-4 text-center text-xs text-stone-400 font-serif">
                            No ready-made pieces matched "{readyMadeSearch}".
                            <button
                              type="button"
                              onClick={() => setFormState((prev) => ({ ...prev, isCustomBag: true }))}
                              className="block mx-auto mt-1.5 text-[11px] font-mono text-[#008080] underline cursor-pointer"
                            >
                              Log as a custom or uncataloged piece instead
                            </button>
                          </div>
                        ) : (
                          filteredReadyMadeBags.map((bag) => {
                            const isSelected = formState.selectedBagId === bag.id || formState.itemName === bag.name;
                            const stock = Number(bag.stock ?? bag.Current_Stock ?? 0);
                            const price = Number(bag.retailPrice ?? bag.price ?? bag.salePrice ?? 0);
                            const imageSrc = bag.photoUrl || (bag.galleryImages && bag.galleryImages[0]);

                            return (
                              <div
                                key={bag.id}
                                onClick={() => {
                                  setFormState((prev) => ({
                                    ...prev,
                                    itemName: bag.name,
                                    selectedBagId: bag.id,
                                    bagStock: stock,
                                    amount: price,
                                    retailValue: price,
                                    isCustomBag: false
                                  }));
                                }}
                                className={`p-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                                  isSelected
                                    ? 'bg-teal-50/70 border-[#008080] shadow-2xs ring-1 ring-[#008080]'
                                    : 'bg-white border-stone-200 hover:border-stone-300 hover:bg-stone-50/70'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                  <div className="w-11 h-11 rounded-lg bg-stone-100 border border-stone-200 overflow-hidden shrink-0 flex items-center justify-center">
                                    {imageSrc ? (
                                      <img src={imageSrc} alt={bag.name} className="w-full h-full object-cover" />
                                    ) : (
                                      <Gift size={16} className="text-amber-700" />
                                    )}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-serif font-bold text-xs text-stone-900 truncate block">
                                        {bag.name}
                                      </span>
                                      {isSelected && <Check size={13} className="text-[#008080] shrink-0" />}
                                    </div>
                                    <div className="flex items-center gap-2 mt-0.5">
                                      <span className="text-[10px] text-stone-500 font-mono truncate">
                                        {bag.baseModel || 'Sam Clutch'} &bull; {bag.handleStyle || bag.color || 'Artisan'}
                                      </span>
                                      {stock > 0 ? (
                                        <span className="text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                                          In Stock: {stock}
                                        </span>
                                      ) : (
                                        <span className="text-[9px] font-mono font-medium px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                                          0 stock &bull; Historical
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="text-right shrink-0">
                                  <span className="font-mono font-bold text-xs text-stone-900 block">
                                    ${price.toFixed(2)}
                                  </span>
                                  <span className="text-[9px] text-stone-400 font-mono uppercase tracking-wider block">
                                    Fair Value
                                  </span>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>

                      {/* Stock Decrement Status Notice */}
                      {formState.selectedBagId && (
                        <div className="pt-1.5">
                          {(formState.bagStock ?? 0) > 0 ? (
                            <div className="p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200 text-emerald-900 text-[11px] font-mono flex items-center justify-between">
                              <span className="flex items-center gap-1.5">
                                <Sparkles size={12} className="text-emerald-700 shrink-0" />
                                <span>Active Inventory: <strong>{formState.bagStock}</strong> on hand</span>
                              </span>
                              <span className="font-semibold text-emerald-800">
                                &rarr; Will auto-deduct {formState.quantity} piece(s) to {Math.max(0, (formState.bagStock ?? 1) - formState.quantity)}
                              </span>
                            </div>
                          ) : (
                            <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-900 text-[11px] font-mono flex items-center justify-between">
                              <span className="flex items-center gap-1.5">
                                <Gift size={12} className="text-amber-700 shrink-0" />
                                <span>0 currently in stock &mdash; records historical charitable donation</span>
                              </span>
                              <span className="text-amber-800">No negative stock</span>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="p-3 bg-white border border-stone-200 rounded-xl space-y-2">
                      <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-600 font-bold">
                        Custom Bag / Piece Name *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Bespoke Custom Clutch (Gold Ribbon & Silk)"
                        value={formState.itemName}
                        onChange={(e) => setFormState({ ...formState, itemName: e.target.value })}
                        className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs focus:outline-none focus:border-[#008080]"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Item input for non-donations */}
              {formState.category !== 'donation' && (
                <div>
                  <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-bold">
                    Item Name / Service *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Sam Clutch, T-Shirt Yarn Skeins, Studio Scissors"
                    value={formState.itemName}
                    onChange={(e) => setFormState({ ...formState, itemName: e.target.value })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080]"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-bold">
                    Quantity
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={formState.quantity}
                    onChange={(e) => setFormState({ ...formState, quantity: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-mono focus:outline-none focus:border-[#008080]"
                  />
                </div>

                <div>
                  <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-bold">
                    {formState.category === 'donation' ? 'Fair Market Value ($) *' : 'Retail Value / Amount ($) *'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    required
                    value={formState.amount}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value) || 0;
                      setFormState({ ...formState, amount: val, retailValue: val });
                    }}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-mono font-bold focus:outline-none focus:border-[#008080]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-bold">
                  Notes / Description
                </label>
                <textarea
                  rows={2}
                  placeholder={formState.category === 'donation' ? 'Charity donation receipt, gala auction notes, tax exemption deduction...' : 'Slow-fashion artisan details, tax write-off justification, batch notes...'}
                  value={formState.notes}
                  onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080]"
                />
              </div>

              <div className="sticky bottom-0 z-20 bg-white pt-3 pb-1 border-t border-stone-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="min-h-[44px] px-4 py-2 border border-stone-200 rounded-xl text-stone-600 hover:bg-stone-50 transition-colors cursor-pointer text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="min-h-[44px] px-5 py-2 bg-[#1C1917] hover:bg-[#008080] text-white rounded-xl text-xs font-mono font-semibold transition-colors cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {isSaving ? 'Writing to Firestore...' : formState.category === 'donation' ? 'Save Donation Record' : 'Write Record to Firestore'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: PURGE / CLEAR ALL EXPENSES SAFEGUARD */}
      {isClearExpensesModalOpen && (
        <div className="fixed inset-0 z-[99999] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-[#FAF8F5] border border-stone-200 rounded-3xl shadow-2xl w-full max-w-md p-6 space-y-4 overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200/80">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h3 className="font-serif font-bold text-lg text-stone-900 leading-tight">
                    Clear All Operating Expenses
                  </h3>
                  <p className="text-[10px] text-stone-500 font-mono mt-0.5">
                    Purge Historical Receipts &amp; Reset Overhead
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsClearExpensesModalOpen(false)}
                className="text-stone-400 hover:text-stone-800 text-sm font-bold cursor-pointer p-1 rounded-lg hover:bg-stone-100 transition-colors"
                title="Cancel"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3.5 text-xs text-stone-700">
              <p className="leading-relaxed">
                Are you sure you want to permanently delete all logged operating expenses and start completely fresh?
              </p>
              <div className="p-3.5 bg-rose-50/80 border border-rose-200/80 rounded-2xl space-y-2 text-rose-900 text-xs">
                <div className="font-bold flex items-center gap-1.5 text-rose-800">
                  <Trash2 size={13} />
                  <span>What will be cleared:</span>
                </div>
                <ul className="list-disc pl-4 space-y-1 text-[11px] text-rose-800/90 font-mono">
                  <li>All past duplicate and imported receipts in the Firestore expenses collection</li>
                  <li>Operating Expenses card will reset to $0.00</li>
                </ul>
              </div>

              <div className="p-3.5 bg-emerald-50/80 border border-emerald-200/80 rounded-2xl space-y-1 text-emerald-900 text-xs">
                <div className="font-bold text-emerald-800">What remains 100% safe:</div>
                <p className="text-[11px] text-emerald-800/90 font-mono">
                  All customer orders, bag sales revenue, and charity donations remain completely intact.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-stone-200/80">
              <button
                type="button"
                onClick={() => setIsClearExpensesModalOpen(false)}
                disabled={isPurgingExpenses}
                className="px-4 py-2 border border-stone-300 hover:bg-stone-100 text-stone-700 rounded-xl font-mono text-xs font-medium cursor-pointer transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handlePurgeAllExpenses}
                disabled={isPurgingExpenses}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-mono text-xs font-bold cursor-pointer transition-colors shadow-xs flex items-center gap-1.5 disabled:opacity-50"
              >
                <Trash2 size={13} />
                <span>{isPurgingExpenses ? 'Purging Receipts from Firestore...' : 'Yes, Purge All Expenses'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION DIALOG FOR SINGLE BOOKKEEPING RECORD DELETION */}
      {recordToDelete && (
        <div className="fixed inset-0 z-[99999] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-[#FAF8F5] border border-stone-200 rounded-3xl shadow-2xl w-full max-w-md p-6 space-y-4 overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200/80">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
                  <Trash2 size={18} />
                </div>
                <div>
                  <h3 className="font-serif font-bold text-lg text-stone-900 leading-tight">
                    Delete Bookkeeping Record
                  </h3>
                  <p className="text-[10px] text-stone-500 font-mono mt-0.5">
                    ID: {recordToDelete.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRecordToDelete(null)}
                className="text-stone-400 hover:text-stone-800 text-sm font-bold cursor-pointer p-1 rounded-lg hover:bg-stone-100 transition-colors"
                title="Cancel"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3.5 text-xs text-stone-600">
              <p className="font-medium text-sm text-stone-900">
                Delete this record? This can't be undone.
              </p>

              <div className="p-3.5 bg-white border border-stone-200 rounded-2xl space-y-2 font-mono text-[11px] shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-stone-400 uppercase text-[10px] tracking-wider">Beneficiary / Event</span>
                  <span className="font-bold text-stone-900 truncate max-w-[200px]">{recordToDelete.eventName || 'General Entry'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-stone-400 uppercase text-[10px] tracking-wider">Item Name</span>
                  <span className="font-bold text-stone-900 truncate max-w-[200px]">{recordToDelete.itemName || recordToDelete.description || 'Artisan Piece'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-stone-400 uppercase text-[10px] tracking-wider">Quantity</span>
                  <span className="font-bold text-stone-900">{Number(recordToDelete.quantity) || 1} piece(s)</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-stone-400 uppercase text-[10px] tracking-wider">Amount</span>
                  <span className="font-bold text-emerald-800">${(Number(recordToDelete.retailValue) || Number(recordToDelete.amount) || 0).toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-stone-400 uppercase text-[10px] tracking-wider">Category</span>
                  <span className="font-bold text-amber-900 uppercase text-[10px] px-2 py-0.5 rounded bg-amber-50 border border-amber-200/60">
                    {recordToDelete.category || recordToDelete.type || 'entry'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-stone-200/80">
              <button
                type="button"
                onClick={() => setRecordToDelete(null)}
                disabled={isDeletingId === recordToDelete.id}
                className="px-4 py-2 border border-stone-300 hover:bg-stone-100 text-stone-700 rounded-xl font-mono text-xs font-medium cursor-pointer transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="confirm-delete-bookkeeping-record"
                onClick={() => performDeleteRecord(recordToDelete)}
                disabled={isDeletingId === recordToDelete.id}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-mono text-xs font-bold cursor-pointer transition-colors shadow-xs flex items-center gap-1.5 disabled:opacity-50"
              >
                <Trash2 size={13} />
                <span>{isDeletingId === recordToDelete.id ? 'Deleting...' : 'Delete'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
