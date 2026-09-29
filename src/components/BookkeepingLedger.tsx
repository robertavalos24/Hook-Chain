import React, { useState, useMemo } from 'react';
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
  User
} from 'lucide-react';
import {
  BookkeepingRecord,
  db,
  doc,
  deleteDoc,
  updateDoc,
  deleteFirestoreBookkeepingRecord,
  updateFirestoreBookkeepingRecord,
  updateFirestoreOrder
} from '../lib/firebase';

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
  category: 'donation' | 'expense' | 'sale' | 'market';
  type: string;
  receiptStatus: string;
  notes?: string;
  sourceType: 'manual' | 'order' | 'material';
  rawRecord?: BookkeepingRecord;
}

interface BookkeepingLedgerProps {
  records: BookkeepingRecord[];
  orders?: any[];
  materials?: any[];
  onDeleteRecord: (id: string, description?: string) => Promise<void> | void;
  onAddRecord: (entry: Partial<BookkeepingRecord>) => Promise<void>;
  onUpdateRecord?: (id: string, updates: Partial<BookkeepingRecord>) => Promise<void> | void;
  onReopenOrder?: (orderId: string) => Promise<void> | void;
  onRefresh?: () => void;
  showToast: (msg: string) => void;
}

export function BookkeepingLedger({
  records,
  orders = [],
  materials = [],
  onDeleteRecord,
  onAddRecord,
  onUpdateRecord,
  onReopenOrder,
  onRefresh,
  showToast
}: BookkeepingLedgerProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'donation' | 'expense' | 'sale' | 'market'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<BookkeepingRecord | null>(null);
  const [recordToDelete, setRecordToDelete] = useState<BookkeepingRecord | null>(null);
  const [deletedRecordIds, setDeletedRecordIds] = useState<Set<string>>(new Set());
  const [isSaving, setIsSaving] = useState(false);
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);

  // Add Form State
  const [formState, setFormState] = useState({
    date: new Date().toISOString().split('T')[0],
    eventName: '',
    customerName: '',
    itemName: '',
    quantity: 1,
    amount: 0,
    retailValue: 0,
    category: 'donation' as 'donation' | 'expense' | 'sale' | 'market',
    description: '',
    receiptStatus: 'Completed',
    notes: ''
  });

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

    // 1. Manual / Direct Bookkeeping Records (from Firestore `bookkeeping`)
    (records || []).forEach((b) => {
      if (deletedRecordIds.has(b.id)) return;
      manualIds.add(b.id);
      const cat = String(b.category || b.type || '').toLowerCase();
      let normalizedCategory: 'donation' | 'expense' | 'sale' | 'market' = 'expense';
      if (cat.includes('donation')) normalizedCategory = 'donation';
      else if (cat.includes('market')) normalizedCategory = 'market';
      else if (cat.includes('sale') || cat.includes('retail') || cat.includes('order')) normalizedCategory = 'sale';
      else normalizedCategory = 'expense';

      const amt = Number(b.retailValue ?? b.amount ?? b.totalBill ?? 0);
      list.push({
        id: b.id,
        date: b.date || (b.createdAt ? b.createdAt.split('T')[0] : '—'),
        eventName: b.eventName || b.vendor || 'Atelier Expense',
        customerName: b.customerName || (b as any).clientName || b.vendor || '',
        itemName: b.itemName || b.description || (b.category ? `Studio ${b.category}` : 'Artisan Goods'),
        description: b.description || b.notes || (b.vendor ? `Purchased from ${b.vendor}` : ''),
        quantity: Number(b.quantity) || 1,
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

    // 2. Real Studio Orders (Completed & Active Orders from orders queue)
    (orders || []).forEach((order) => {
      const orderId = String(order.id || order.orderId || '');
      if (!orderId || manualIds.has(orderId)) return;

      const isMarketPOS = order.origin === 'Market_POS' || Boolean(order.marketName) || Boolean(order.marketId);
      const category: 'market' | 'sale' = isMarketPOS ? 'market' : 'sale';
      const type = isMarketPOS ? 'market_sale' : 'bespoke_sale';

      const rawPrice =
        Number(order.customPrice) ||
        Number(order.totalAmount) ||
        Number(order.totalPrice) ||
        Number(order.retailPrice) ||
        Number(order.depositAmount) ||
        0;

      const itemsCount = Array.isArray(order.items) && order.items.length > 0
        ? order.items.reduce((sum: number, it: any) => sum + (Number(it.quantity) || 1), 0)
        : 1;

      const itemsDesc = Array.isArray(order.items) && order.items.length > 0
        ? order.items.map((it: any) => `${it.quantity || 1}x ${it.name}`).join(', ')
        : (order.bagName || order.recipeName || 'Handcrafted Bespoke Bag');

      const eventName = isMarketPOS
        ? (order.marketName || 'Dallas Atelier Market')
        : (order.deliveryMethod === 'pickup' ? 'Studio Commission (Pickup)' : 'Bespoke Client Commission');

      const desc = isMarketPOS
        ? `In-Person POS Sale (${order.tenderType || 'CASH'})${order.customerName && order.customerName !== 'Walk-up Customer' ? ` · ${order.customerName}` : ''}`
        : `Client: ${order.customerName || 'Studio Client'}${order.variationName ? ` (${order.variationName})` : ''}${order.yarnColorName ? ` · Color: ${order.yarnColorName}` : ''}`;

      list.push({
        id: orderId,
        date: order.createdAt ? order.createdAt.split('T')[0] : (order.date || '—'),
        eventName,
        customerName: order.customerName || (order as any).clientName || (order as any).customer || '',
        itemName: itemsDesc,
        description: desc,
        quantity: itemsCount,
        amount: rawPrice,
        retailValue: rawPrice,
        category,
        type,
        receiptStatus: order.status || 'Paid & Complete',
        notes: `Customer: ${order.customerName || 'Studio Client'}${order.customerEmail ? ` (${order.customerEmail})` : ''} · Order #${orderId}`,
        sourceType: 'order'
      });
    });

    // Sort descending by date
    list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return list;
  }, [records, orders, deletedRecordIds]);

  // Tab Badge Counts
  const tabCounts = useMemo(() => {
    let donation = 0;
    let expense = 0;
    let sale = 0;
    let market = 0;
    unifiedRecords.forEach((item) => {
      if (item.category === 'donation') donation++;
      if (item.category === 'expense' || item.type === 'cogs') expense++;
      if (item.category === 'sale' || item.type.includes('sale') || item.category === 'market') sale++;
      if (item.category === 'market' || item.type.includes('market') || item.eventName.toLowerCase().includes('market')) market++;
    });
    return { all: unifiedRecords.length, donation, expense, sale, market };
  }, [unifiedRecords]);

  // Filtered Records with resilient field searching & category segmentation
  const filteredRecords = useMemo(() => {
    return unifiedRecords.filter((b) => {
      if (deletedRecordIds.has(b.id)) return false;
      if (categoryFilter !== 'all') {
        const cat = String(b.category || b.type || '').toLowerCase();
        const type = String(b.type || '').toLowerCase();
        const event = String(b.eventName || '').toLowerCase();

        if (categoryFilter === 'donation') {
          if (!cat.includes('donation') && !type.includes('donation')) return false;
        } else if (categoryFilter === 'expense') {
          if (!cat.includes('expense') && !cat.includes('cogs') && !type.includes('cogs') && !type.includes('expense') && !type.includes('material') && !type.includes('suppl') && !type.includes('fee')) return false;
        } else if (categoryFilter === 'sale') {
          // Shows all sales: bespoke commissions, retail sales, and market sales
          if (!cat.includes('sale') && !cat.includes('retail') && !type.includes('sale') && !type.includes('commission') && !cat.includes('market') && !type.includes('market')) return false;
        } else if (categoryFilter === 'market') {
          // Shows all market entries: market sales, pop-ups, booth fees
          if (!cat.includes('market') && !type.includes('market') && !event.includes('market')) return false;
        }
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchDesc = String(b.description || '').toLowerCase().includes(q);
        const matchItem = String(b.itemName || '').toLowerCase().includes(q);
        const matchEvent = String(b.eventName || '').toLowerCase().includes(q);
        const matchCustomer = String(b.customerName || '').toLowerCase().includes(q);
        const matchId = String(b.id || '').toLowerCase().includes(q);
        if (!matchDesc && !matchItem && !matchEvent && !matchId && !matchCustomer) return false;
      }
      return true;
    });
  }, [unifiedRecords, categoryFilter, searchQuery, deletedRecordIds]);

  // Directive 3 & 4: Financial Metric Cards with robust calculations and zero-duplicate accounting
  const stats = useMemo(() => {
    let totalDonationAmount = 0;
    let totalDonationCount = 0;
    let totalPieces = 0;
    let bookkeepingExpenses = 0;
    let bookkeepingSalesRevenue = 0;
    const countedSaleIds = new Set<string>();

    // 1. Accumulate Bookkeeping Records (All accumulation wrapped in Number(value) || 0)
    (records || []).forEach((b) => {
      if (deletedRecordIds.has(b.id)) return;
      const rawAmt = Number(b.retailValue) || Number(b.amount) || Number(b.totalBill) || 0;
      const amt = Number(rawAmt) || 0;
      const rawQty = Number(b.quantity) || 1;
      const qty = Number(rawQty) || 1;
      const cat = String(b.category || b.type || '').toLowerCase();
      const type = String(b.type || '').toLowerCase();

      if (cat.includes('donation')) {
        totalDonationAmount += amt;
        totalDonationCount += 1;
        totalPieces += qty;
      } else if (
        cat.includes('expense') ||
        cat.includes('cogs') ||
        cat.includes('material') ||
        cat.includes('supply') ||
        cat.includes('suppl') ||
        cat.includes('equip') ||
        cat.includes('util') ||
        cat.includes('subscript') ||
        cat.includes('service') ||
        cat.includes('other') ||
        type.includes('fee') ||
        type === 'expense'
      ) {
        bookkeepingExpenses += amt;
      } else if (cat.includes('sale') || cat.includes('market') || cat.includes('retail') || type.includes('sale')) {
        bookkeepingSalesRevenue += amt;
        if (b.id) countedSaleIds.add(String(b.id));
        if ((b as any).orderId) countedSaleIds.add(String((b as any).orderId));
      }
    });

    // 2. Accumulate Completed Orders Revenue (Gross Revenue - strictly deduplicated)
    let completedOrdersRevenue = 0;
    let completedOrdersCount = 0;
    (orders || []).forEach((order) => {
      const oId = String(order?.id || order?.orderId || '');
      if (!oId || countedSaleIds.has(oId)) return; // Strictly prevent duplicate counting
      countedSaleIds.add(oId);

      const status = String(order?.status || '').toLowerCase();
      const isCompleted =
        status.includes('completed') ||
        status.includes('paid') ||
        status.includes('shipped') ||
        status.includes('pickup');

      if (isCompleted) {
        completedOrdersCount += 1;
        const rawPrice =
          Number(order.customPrice) ||
          Number(order.totalAmount) ||
          Number(order.totalPrice) ||
          Number(order.retailPrice) ||
          Number(order.amountPaid) ||
          0;
        completedOrdersRevenue += Number(rawPrice) || 0;
      }
    });

    // Directive 4 Calculations:
    // - Gross Revenue (sum of all completed sales/orders + manual sales)
    const grossRevenue = (Number(completedOrdersRevenue) || 0) + (Number(bookkeepingSalesRevenue) || 0);

    // - Material COGS & Expenses (sum of logged expenses)
    const materialCOGS = Number(bookkeepingExpenses) || 0;

    // - Net Profit (Gross Revenue minus Material COGS)
    const netProfit = (Number(grossRevenue) || 0) - (Number(materialCOGS) || 0);

    return {
      grossRevenue: Number(grossRevenue) || 0,
      materialCOGS: Number(materialCOGS) || 0,
      netProfit: Number(netProfit) || 0,
      totalDonationAmount: Number(totalDonationAmount) || 0,
      totalDonationCount: Number(totalDonationCount) || 0,
      totalPieces: Number(totalPieces) || 0,
      completedOrdersCount: Number(completedOrdersCount) || 0,
      totalEntries: unifiedRecords.length
    };
  }, [records, orders, deletedRecordIds, unifiedRecords.length]);

  // Directive 1: Bookkeeping CRUD (Delete) - Direct execution against Firestore and server
  const performDeleteRecord = async (entry: UnifiedLedgerItem | BookkeepingRecord) => {
    const itemDesc = entry.itemName || entry.eventName || entry.description || 'this entry';
    
    // Check if this is a derived system record
    if ('sourceType' in entry && entry.sourceType !== 'manual') {
      showToast(`ℹ️ System ${entry.sourceType} records are managed in their dedicated studio tab.`);
      setRecordToDelete(null);
      return;
    }

    setIsDeletingId(entry.id);

    // Optimistically remove from view immediately
    setDeletedRecordIds((prev) => new Set(prev).add(entry.id));

    try {
      // 1. Direct deleteDoc against Firestore Bookkeeping & Donations collections
      await Promise.allSettled([
        deleteDoc(doc(db, 'bookkeeping', entry.id)),
        deleteDoc(doc(db, 'Bookkeeping', entry.id)),
        deleteDoc(doc(db, 'donations', entry.id)),
        deleteDoc(doc(db, 'Donations', entry.id))
      ]);

      // 2. Direct server API endpoints
      await Promise.allSettled([
        fetch(`/api/bookkeeping/${encodeURIComponent(entry.id)}`, { method: 'DELETE' }),
        fetch(`/api/donations/${encodeURIComponent(entry.id)}`, { method: 'DELETE' })
      ]);

      // 3. Synchronize via helper
      await deleteFirestoreBookkeepingRecord(entry.id).catch(() => {});

      // 4. Notify parent handler
      if (onDeleteRecord) {
        await onDeleteRecord(entry.id, itemDesc);
      }

      showToast(`✅ Bookkeeping entry "${itemDesc}" deleted from Firestore.`);
      setRecordToDelete(null);
    } catch (err: any) {
      console.error('Failed to delete bookkeeping record:', err);
      showToast(`⚠️ Failed to delete record: ${err?.message || 'Error'}`);
    } finally {
      setIsDeletingId(null);
    }
  };

  // Directive 1: Bookkeeping CRUD (Delete) with window.confirm safeguard & in-UI modal safeguard
  const handleDeleteRecord = async (entry: UnifiedLedgerItem) => {
    if (entry.sourceType !== 'manual') {
      showToast(`ℹ️ System ${entry.sourceType} records are synchronized live from the studio queue.`);
      return;
    }

    const itemDesc = entry.itemName || entry.eventName || entry.description || 'this entry';
    const amountVal = (Number(entry.retailValue) || Number(entry.amount) || 0).toFixed(2);

    let nativeConfirmed = false;
    try {
      nativeConfirmed = window.confirm(
        `Are you sure you want to permanently delete "${itemDesc}" ($${amountVal}) from the bookkeeping ledger and Firestore? This action cannot be undone.`
      );
    } catch (_) {
      nativeConfirmed = false;
    }

    if (nativeConfirmed) {
      await performDeleteRecord(entry);
    } else {
      setRecordToDelete(entry as any);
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
        notes: ''
      });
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
                {records.length} Total Records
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
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="px-4 py-2.5 bg-[#1C1917] hover:bg-[#008080] text-white rounded-xl text-xs font-mono font-semibold flex items-center gap-2 transition-colors shadow-2xs cursor-pointer"
            >
              <Plus size={14} />
              <span>Log Manual Entry</span>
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

        {/* Directive 4: Financial Metric Cards explicitly displaying Gross Revenue, Material COGS & Expenses, Net Profit */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {/* Card 1: Gross Revenue */}
          <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-900 font-bold block">
                Gross Revenue
              </span>
              <DollarSign size={14} className="text-emerald-700" />
            </div>
            <div className="text-2xl font-serif font-bold text-emerald-950 mt-1">
              ${stats.grossRevenue.toFixed(2)}
            </div>
            <span className="text-[11px] text-emerald-800/80 font-mono mt-1 block">
              {stats.completedOrdersCount} completed client sales &amp; orders
            </span>
          </div>

          {/* Card 2: Material COGS & Expenses */}
          <div className="p-4 rounded-xl bg-rose-50/70 border border-rose-200">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-rose-900 font-bold block">
                Material COGS &amp; Expenses
              </span>
              <Package size={14} className="text-rose-700" />
            </div>
            <div className="text-2xl font-serif font-bold text-rose-950 mt-1">
              ${stats.materialCOGS.toFixed(2)}
            </div>
            <span className="text-[11px] text-rose-800/80 font-mono mt-1 block">
              Raw fiber, hardware &amp; atelier supplies
            </span>
          </div>

          {/* Card 3: Net Profit */}
          <div className={`p-4 rounded-xl border ${stats.netProfit >= 0 ? 'bg-teal-50/70 border-teal-200' : 'bg-amber-50/70 border-amber-200'}`}>
            <div className="flex items-center justify-between">
              <span className={`text-[10px] font-mono uppercase tracking-wider font-bold block ${stats.netProfit >= 0 ? 'text-[#008080]' : 'text-amber-900'}`}>
                Net Profit
              </span>
              <TrendingUp size={14} className={stats.netProfit >= 0 ? 'text-[#008080]' : 'text-amber-700'} />
            </div>
            <div className={`text-2xl font-serif font-bold mt-1 ${stats.netProfit >= 0 ? 'text-teal-950' : 'text-amber-950'}`}>
              ${stats.netProfit.toFixed(2)}
            </div>
            <span className={`text-[11px] font-mono mt-1 block ${stats.netProfit >= 0 ? 'text-teal-800/80' : 'text-amber-800/80'}`}>
              Gross Revenue minus Material COGS
            </span>
          </div>

          {/* Card 4: Charitable Donations */}
          <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-amber-900 font-bold block">
                Charitable Donations
              </span>
              <Gift size={14} className="text-amber-700" />
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-serif font-bold text-amber-950">
                ${stats.totalDonationAmount.toFixed(2)}
              </span>
              <span className="text-xs font-mono font-semibold text-amber-800">
                ({stats.totalPieces} bags)
              </span>
            </div>
            <span className="text-[11px] text-amber-700/80 font-mono mt-1 block">
              {stats.totalDonationCount} registered donation log(s)
            </span>
          </div>
        </div>

        {/* Filters & Search */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by event name, item, description, or record ID..."
              className="w-full pl-9 pr-4 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs focus:outline-none focus:border-[#008080]"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 text-xs"
              >
                &times;
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            <Filter size={14} className="text-stone-400 shrink-0" />
            <div className="flex gap-1.5">
              {[
                { id: 'all', label: `All Records (${tabCounts.all})` },
                { id: 'expense', label: `Expenses / COGS (${tabCounts.expense})` },
                { id: 'sale', label: `Sales (${tabCounts.sale})` },
                { id: 'market', label: `Markets (${tabCounts.market})` },
                { id: 'donation', label: `Donations (${tabCounts.donation})` }
              ].map((tab) => (
                <button
                  key={tab.id}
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
        </div>

        {/* Bookkeeping Table */}
        <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white">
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
                filteredRecords.map((entry) => {
                  const cat = String(entry.category || entry.type || '').toLowerCase();
                  const type = String(entry.type || '').toLowerCase();
                  const isDonation = cat === 'donation' || type.includes('donation');
                  const isMarket = cat === 'market' || type.includes('market');
                  const isExpense = cat === 'expense' || type.includes('cogs') || type.includes('expense');
                  const isSale = cat === 'sale' || type.includes('sale') || type.includes('bespoke');
                  const isDeleting = isDeletingId === entry.id;

                  const displayValue = Number(entry.retailValue) || Number(entry.amount) || 0;
                  const displayQty = Number(entry.quantity) || 1;

                  return (
                    <tr key={entry.id} className="hover:bg-stone-50/80 transition-colors">
                      <td className="py-3.5 px-4 whitespace-nowrap font-mono text-stone-700 font-medium">
                        {entry.date}
                      </td>
                      <td className="py-3.5 px-4 min-w-[170px] max-w-[220px] break-words">
                        {/* Display Customer / Client Name prominently if it's not a market or donation */}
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
                            {/* If it's a market sale or other record with a recorded patron/client name */}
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
                        ) : isExpense ? (
                          entry.sourceType === 'material' || type.includes('cogs') ? (
                            <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-100 text-rose-900 border border-rose-200">
                              Material COGS
                            </span>
                          ) : (
                            <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-50 text-rose-800 border border-rose-200">
                              Studio Expense
                            </span>
                          )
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
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono font-bold text-stone-700 whitespace-nowrap">
                        {displayQty}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <span className={`font-mono font-bold text-sm ${isDonation ? 'text-amber-900' : isExpense ? 'text-rose-700' : 'text-stone-900'}`}>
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
                        <div className="flex items-center justify-end gap-1.5 flex-nowrap">
                          {entry.sourceType === 'manual' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleOpenEditModal(entry.rawRecord || (entry as any))}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono font-medium text-stone-700 bg-stone-100 hover:bg-[#008080] hover:text-white rounded-lg border border-stone-200 hover:border-[#008080] transition-colors cursor-pointer shadow-2xs"
                                title="Edit Record in Firestore"
                              >
                                <Edit2 size={12} />
                                <span>Edit</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDeleteRecord(entry)}
                                disabled={isDeleting}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono font-medium text-rose-700 bg-rose-50 hover:bg-rose-600 hover:text-white rounded-lg border border-rose-200 hover:border-rose-600 transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
                                title="Permanently Delete Record from Firestore"
                              >
                                <Trash2 size={12} />
                                <span>{isDeleting ? 'Deleting...' : 'Delete'}</span>
                              </button>
                            </>
                          ) : entry.sourceType === 'order' ? (
                            <div className="flex items-center justify-end gap-1.5">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono font-medium text-teal-800 bg-teal-50 rounded-lg border border-teal-200/60" title="Synchronized live from studio orders">
                                Orders Record
                              </span>
                              {onReopenOrder && (
                                <button
                                  type="button"
                                  onClick={() => onReopenOrder(entry.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono font-medium text-amber-900 bg-amber-50 hover:bg-amber-100 rounded-lg border border-amber-200 transition-colors cursor-pointer shadow-2xs"
                                  title="Move this order back to active Orders queue to work on again"
                                >
                                  <RotateCcw size={12} />
                                  <span>Work on Again</span>
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-mono font-medium text-stone-600 bg-stone-100 rounded-lg border border-stone-200" title="Synchronized from raw material inventory stock">
                              Inventory Stock
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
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

              <div className="pt-3 border-t border-stone-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setEditingRecord(null);
                  }}
                  className="px-4 py-2 border border-stone-200 rounded-xl text-stone-600 font-medium hover:bg-stone-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 bg-[#008080] hover:bg-[#006666] text-white rounded-xl font-medium transition-colors shadow-xs cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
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
          <div className="bg-white border border-stone-200 rounded-2xl shadow-2xl w-full max-w-lg p-6 space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-teal-50 text-[#008080] border border-teal-100">
                  <Receipt size={16} />
                </div>
                <h3 className="font-serif font-bold text-lg text-stone-900">
                  Log Fiscal / Bookkeeping Record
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
                    onChange={(e) => setFormState({ ...formState, category: e.target.value as any })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080]"
                  >
                    <option value="expense">Material Expense / COGS</option>
                    <option value="sale">Retail Bag Sale / Commission</option>
                    <option value="market">Market Pop-up Sale or Fee</option>
                    <option value="donation">Charitable Donation</option>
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

              <div>
                <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-bold">
                  Event / Beneficiary / Vendor *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dallas LGBTQ+ Community Center, Dallas Farmers Market"
                  value={formState.eventName}
                  onChange={(e) => setFormState({ ...formState, eventName: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080]"
                />
              </div>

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

              <div>
                <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-bold">
                  Item Name / Service *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sam Clutch (Natural Beige), T-Shirt Yarn Skeins"
                  value={formState.itemName}
                  onChange={(e) => setFormState({ ...formState, itemName: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080]"
                />
              </div>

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
                    Retail Value / Amount ($) *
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
                  placeholder="Slow-fashion artisan details, tax write-off justification, batch notes..."
                  value={formState.notes}
                  onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080]"
                />
              </div>

              <div className="pt-3 border-t border-stone-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 border border-stone-200 rounded-xl text-stone-600 hover:bg-stone-50 transition-colors cursor-pointer text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 bg-[#1C1917] hover:bg-[#008080] text-white rounded-xl text-xs font-mono font-semibold transition-colors cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {isSaving ? 'Writing to Firestore...' : 'Write Record to Firestore'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DIRECTIVE 1: IN-UI SAFEGUARD MODAL FOR PERMANENT FIRESTORE DELETION */}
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
                    Firestore ID: {recordToDelete.id}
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
              <p className="font-sans text-stone-700 leading-relaxed">
                Are you sure you want to permanently delete this donation record from the studio ledger and Firestore? This action will execute <code className="font-mono text-rose-800 bg-rose-50 px-1 py-0.5 rounded text-[11px]">deleteDoc</code> and cannot be undone.
              </p>

              <div className="p-3.5 bg-white border border-stone-200 rounded-2xl space-y-2 font-mono text-[11px] shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-stone-400 uppercase text-[10px] tracking-wider">Beneficiary / Event</span>
                  <span className="font-bold text-stone-900 truncate max-w-[200px]">{recordToDelete.eventName || 'General Community'}</span>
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
                  <span className="text-stone-400 uppercase text-[10px] tracking-wider">Retail Valuation</span>
                  <span className="font-bold text-emerald-800">${(Number(recordToDelete.retailValue) || Number(recordToDelete.amount) || 0).toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-stone-400 uppercase text-[10px] tracking-wider">Category</span>
                  <span className="font-bold text-amber-900 uppercase text-[10px] px-2 py-0.5 rounded bg-amber-50 border border-amber-200/60">
                    {recordToDelete.category || recordToDelete.type || 'donation'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-stone-200/80">
              <button
                type="button"
                onClick={() => setRecordToDelete(null)}
                className="px-4 py-2 border border-stone-300 hover:bg-stone-100 text-stone-700 rounded-xl font-mono text-xs font-medium cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => performDeleteRecord(recordToDelete)}
                disabled={isDeletingId === recordToDelete.id}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-mono text-xs font-bold cursor-pointer transition-colors shadow-xs flex items-center gap-1.5 disabled:opacity-50"
              >
                <Trash2 size={13} />
                <span>{isDeletingId === recordToDelete.id ? 'Deleting from Firestore...' : 'Confirm Permanent Delete'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
