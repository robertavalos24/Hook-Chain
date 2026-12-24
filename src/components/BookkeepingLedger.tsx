import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, DollarSign, Download, Edit2, FileText, Gift, Heart, Layers, Package, Plus, RefreshCw, RotateCcw, Search, Tag, Trash2,
  TrendingUp, X
} from 'lucide-react';
import { clearAllFirestoreExpenses, deleteFirestoreBookkeepingRecord, isReadyMadeBag, type BookkeepingRecord, type New } from '../lib/firebase';
import { draftOf, draftToOpen, entryKind, entryToAdd, gaveABag, givenAwayTo, isTouched, type EntryDraft, type EntryKind } from '../lib/bookEntry';
import {
  bookRows, bookSheet, bookTotals, EVERYTHING, howManyIn, moreIn, rowActions, rowChanges, rowsUnder, shownRows, stitchingIn, whoIn, type BookFilter, type BookRow, type RowAction
} from '../lib/bookRows';
import { dallasToday, dayInWords } from '../lib/dallasDay';
import type { LeatherPiece } from '../lib/leatherPieces';
import { dollars } from '../lib/money';
import type { MaterialFilter } from '../lib/saleMaterial';
import { downloadCsv, toCsv } from '../lib/studioReports';
import { readReply, whyNotSaved } from '../lib/studioSave';
import BookEntryForm from './BookEntryForm';
import CloseOnEscape from './CloseOnEscape';
import MaterialSwitch from './MaterialSwitch';
import MoreMenu, { type MoreMenuItem } from './MoreMenu';

interface BookkeepingLedgerProps {
  records: BookkeepingRecord[];
  orders?: any[];
  materials?: any[];
  recipes?: any[];
  markets?: any[];
  /** Takes an entry that was deleted off the page. */
  onDeleteRecord: (id: string) => void;
  /** Saves a new entry. Answers why it wasn't saved, or nothing when it was. */
  onAddRecord: (entry: New<BookkeepingRecord>) => Promise<string>;
  /** Saves an edited entry. Answers why it wasn't saved, or nothing when it was. */
  onUpdateRecord: (id: string, updates: Partial<BookkeepingRecord>) => Promise<string>;
  onOpenOrder?: (orderId: string) => void;
  /** Opens the order where the cost of its materials is typed in. */
  onChangeOrderCost?: (orderId: string) => void;
  onReopenOrder?: (orderId: string) => Promise<void> | void;
  /** Asks whether to delete an order. Its entry in the books goes with it. */
  onDeleteOrder?: (orderId: string) => void;
  onOpenLeather?: () => void;
  onRefresh?: () => void;
  showToast: (msg: string, tone?: 'success' | 'error') => void;
}

const PAGE_SIZE = 25;
const BOX = 'w-full px-3 py-2 min-h-[44px] bg-stone-50 border border-stone-200 rounded-xl text-[13px] text-stone-700 focus:outline-none focus:border-[#7A5D33]';
const QUIET_BUTTON = 'min-h-[44px] px-3.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-[13px] text-stone-700 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';

const counted = (count: number, one: string, more = `${one}s`): string => `${count} ${count === 1 ? one : more}`;
const entries = (count: number): string => counted(count, 'entry', 'entries');

const TABS: Array<{ id: BookFilter['tab']; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'sale', label: 'Sales & Orders' },
  { id: 'cogs', label: 'Bag costs' },
  { id: 'expense', label: 'Other expenses' },
  { id: 'market', label: 'Markets' },
  { id: 'donation', label: 'Donations' }
];

const KIND_LOOK: Record<EntryKind, string> = {
  Donation: 'bg-amber-100 text-amber-900 border-amber-300',
  'Market fee': 'bg-rose-50 text-rose-800 border-rose-200',
  'Market sale': 'bg-[#F5EFE6] text-[#7A5D33] border-[#E8DCC8]',
  'Studio sale': 'bg-emerald-100 text-emerald-900 border-emerald-200',
  Sale: 'bg-emerald-100 text-emerald-900 border-emerald-200',
  'Bag cost': 'bg-indigo-50 text-indigo-900 border-indigo-200',
  Materials: 'bg-indigo-50 text-indigo-900 border-indigo-200',
  Expense: 'bg-rose-50 text-rose-800 border-rose-200',
  Entry: 'bg-stone-100 text-stone-700 border-stone-200'
};
const KIND_ICON: Partial<Record<EntryKind, typeof Gift>> = { Donation: Gift, 'Bag cost': Layers, Materials: Layers, Expense: Tag, 'Market fee': Tag };

function KindLabel({ row }: { row: BookRow }) {
  const kind = entryKind(row);
  const Icon = KIND_ICON[kind];
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${KIND_LOOK[kind]}`}>
      {Icon && <Icon size={10} aria-hidden="true" />}
      {kind}
    </span>
  );
}

const Amount = ({ row }: { row: BookRow }) => (
  <span className={`font-bold text-sm ${row.cancelled ? 'text-stone-400 line-through' : 'text-stone-900'}`}>{dollars(row.amount)}</span>
);

/** What a row says besides its name: how it stands, what was written about it, and what its bags cost to make. */
function RowSays({ row, filter }: { row: BookRow; filter: MaterialFilter }) {
  const more = moreIn(row);
  const stitching = stitchingIn(row, filter);
  const cost = row.cost || 0;
  return (
    <>
      {row.status !== 'Completed' && <div className="text-[12px] text-stone-500 mt-0.5">{row.status}</div>}
      {more && <p className="text-[12px] text-stone-500 mt-0.5 line-clamp-3 xl:line-clamp-2 break-words" title={more}>{more}</p>}
      {cost > 0 && row.amount > 0 && (
        <div className="flex items-center gap-1.5 mt-1 text-[11px] flex-wrap">
          <span className="px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 border border-stone-200" title="What the bags in this sale cost to make">Cost to make: {dollars(cost)}</span>
          <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200" title="What is left of the price">{Math.round(((row.amount - cost) / row.amount) * 100)}% margin</span>
        </div>
      )}
      {stitching && <p className="mt-1 text-[12px] text-stone-500" data-testid="leather-hours-line">{stitching}</p>}
    </>
  );
}

/** Asks before something is deleted for good. It stays open and says why when that didn't work. */
function AskFirst({ title, button, testId, onYes, onClose, children }: { title: string; button: string; testId: string; onYes: () => Promise<string>; onClose: () => void; children: React.ReactNode }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const go = async () => {
    setProblem('');
    setBusy(true);
    const why = await onYes();
    setBusy(false);
    if (why) setProblem(why);
    else onClose();
  };
  return (
    <div className="fixed inset-0 z-[99999] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <CloseOnEscape close={onClose} busy={busy} />
      <div role="dialog" aria-modal="true" aria-labelledby="books-question" className="w-full max-w-md bg-white border border-stone-200 rounded-2xl shadow-2xl p-5 space-y-4 animate-fadeIn">
        <div className="flex items-center justify-between gap-3">
          <h3 id="books-question" className="font-serif font-bold text-lg text-stone-900">{title}</h3>
          <button type="button" onClick={onClose} disabled={busy} title="Close" aria-label="Close" className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-stone-500 hover:text-stone-900 cursor-pointer disabled:opacity-40">
            <X size={18} />
          </button>
        </div>
        <div className="space-y-3 text-[13px] text-stone-700">{children}</div>
        {problem && <p role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-md text-[13px] text-rose-700">{problem}</p>}
        <div className="flex items-center justify-end gap-2.5">
          <button type="button" onClick={onClose} disabled={busy} className={QUIET_BUTTON}>Cancel</button>
          <button type="button" data-testid={testId} onClick={go} disabled={busy} className="min-h-[44px] px-4 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-[13px] font-medium transition-colors cursor-pointer disabled:opacity-50">
            {busy ? 'Deleting…' : button}
          </button>
        </div>
      </div>
    </div>
  );
}

export function BookkeepingLedger({
  records,
  orders = [],
  materials = [],
  recipes = [],
  markets = [],
  onDeleteRecord,
  onAddRecord,
  onUpdateRecord,
  onOpenOrder,
  onChangeOrderCost,
  onReopenOrder,
  onDeleteOrder,
  onOpenLeather,
  onRefresh,
  showToast
}: BookkeepingLedgerProps) {
  const [filter, setFilter] = useState<BookFilter>(EVERYTHING);
  const [page, setPage] = useState(1);
  /** The open form: what it starts with, and the row that is edited. */
  const [form, setForm] = useState<{ start: EntryDraft; row?: BookRow } | null>(null);
  /** A new entry that was put away before it was saved. */
  const [kept, setKept] = useState<EntryDraft | null>(null);
  const [rowToDelete, setRowToDelete] = useState<BookRow | null>(null);
  const [isClearing, setIsClearing] = useState(false);
  const listTop = useRef<HTMLDivElement>(null);

  // What each leather bag cost and how long it took are kept on the bag, so a cost added after a sale still counts.
  const [leatherBags, setLeatherBags] = useState<LeatherPiece[] | null>(null);
  const [leatherCostsFailed, setLeatherCostsFailed] = useState(false);
  useEffect(() => {
    let left = false;
    void readReply(fetch('/api/leather-pieces')).then((answer) => {
      if (left) return;
      const found = answer.ok && Array.isArray(answer.body?.data);
      if (found) setLeatherBags(answer.body.data);
      setLeatherCostsFailed(!found);
    });
    return () => {
      left = true;
    };
  }, []);

  const rows = useMemo(() => bookRows({ entries: records, orders, recipes, leatherBags }), [records, orders, recipes, leatherBags]);
  const shown = useMemo(() => shownRows(rows, filter), [rows, filter]);
  const totals = useMemo(() => bookTotals(shown), [shown]);
  const bags = useMemo(() => (materials || []).filter(isReadyMadeBag), [materials]);
  const isFiltered = Object.entries(EVERYTHING).some(([box, everything]) => filter[box as keyof BookFilter].trim() !== everything);
  const withoutCost = shown.filter((row) => row.leatherCostMissing).length;

  const change = (part: Partial<BookFilter>) => {
    setFilter({ ...filter, ...part });
    setPage(1);
  };

  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const at = Math.min(page, pages);
  const onPage = shown.slice((at - 1) * PAGE_SIZE, at * PAGE_SIZE);
  const turnTo = (next: number) => {
    setPage(next);
    listTop.current?.scrollIntoView({ block: 'start' });
  };

  const closeForm = (typed?: EntryDraft) => {
    if (!form?.row) {
      if (typed && isTouched(typed)) setKept(typed);
      else if (form?.start === kept) setKept(null);
    }
    setForm(null);
  };

  const saveEntry = async (draft: EntryDraft): Promise<string> => {
    if (!form?.row) return onAddRecord(entryToAdd(draft));
    const problem = await onUpdateRecord(form.row.id, rowChanges(form.row, draft));
    if (!problem) showToast(`"${draft.what.trim()}" saved.`);
    return problem;
  };

  const deleteEntry = async ({ id, item }: BookRow): Promise<string> => {
    const reply = await deleteFirestoreBookkeepingRecord(id);
    if (!reply.ok) return whyNotSaved(reply, `"${item}" wasn't deleted. Check your connection and try again.`);
    onDeleteRecord(id);
    onRefresh?.();
    showToast(`"${item}" deleted from your books.`);
    return '';
  };

  const expenses = useMemo(() => shownRows(rows, { ...EVERYTHING, tab: 'expense' }), [rows]);
  const clearExpenses = async (): Promise<string> => {
    const reply = await clearAllFirestoreExpenses();
    if (!reply.ok) return whyNotSaved(reply, "Your expenses weren't cleared. Check your connection and try again.");
    expenses.forEach((row) => onDeleteRecord(row.id));
    onRefresh?.();
    showToast('All expenses cleared.');
    return '';
  };

  const download = () => {
    if (!rows.length) return showToast('There are no entries to download yet.', 'error');
    const sheet = bookSheet(rows);
    downloadCsv(`hook-and-chain-bookkeeping-${dallasToday()}.csv`, toCsv(sheet.header, sheet.rows));
    showToast('Spreadsheet downloaded.');
  };

  const menuOf = (row: BookRow): MoreMenuItem[] => {
    const id = row.orderId || '';
    const gone = <Trash2 size={14} />;
    const offers: Record<RowAction, MoreMenuItem | undefined> = {
      edit: { label: 'Edit entry', icon: <Edit2 size={14} />, onSelect: () => setForm({ start: draftOf(row.entry), row }) },
      details: onOpenOrder && { label: 'Order details', icon: <FileText size={14} />, onSelect: () => onOpenOrder(id) },
      again: onReopenOrder && { label: 'Work on it again', icon: <RotateCcw size={14} />, onSelect: () => void onReopenOrder(id) },
      cost: onChangeOrderCost && { label: 'Change what it cost', icon: <Edit2 size={14} />, onSelect: () => onChangeOrderCost(id) },
      leather: onOpenLeather && { label: 'Change it under Leather bags', icon: <Edit2 size={14} />, onSelect: onOpenLeather },
      delete: { label: 'Delete entry', icon: gone, danger: true, testId: `bookkeeping-menu-delete-${row.id}`, onSelect: () => setRowToDelete(row) },
      'delete-order': onDeleteOrder && {
        label: row.category === 'donation' ? 'Delete donation' : 'Delete order', icon: gone, danger: true, testId: `bookkeeping-menu-delete-${row.id}`, onSelect: () => onDeleteOrder(id)
      }
    };
    return rowActions(row).flatMap((action) => offers[action] ?? []);
  };
  const moreFor = (row: BookRow, testId: string) => {
    const items = menuOf(row);
    return items.length > 0 && <MoreMenu label={`More for ${row.item}`} testId={`${testId}-${row.id}`} direction="down" items={items} />;
  };

  const tiles = [
    { id: 'revenue', label: 'Sales', Icon: DollarSign, amount: totals.sales, says: [counted(totals.saleCount, 'sale')] },
    { id: 'cogs', label: 'Bag costs', Icon: Layers, amount: totals.costs, says: [`Yarn, leather and hardware${totals.sales > 0 ? ` (${Math.round(totals.margin)}% margin)` : ''}`] },
    { id: 'expenses', label: 'Other expenses', Icon: Package, amount: totals.expenses, says: ['Tools, postage, market fees, software'] },
    { id: 'net-profit', label: 'Profit', Icon: TrendingUp, amount: totals.profit, says: ['Sales minus bag costs and expenses'] },
    { id: 'donations', label: 'Donations', Icon: Gift, amount: totals.donations, says: [counted(totals.bagsGiven, 'bag'), counted(totals.donationCount, 'donation')] }
  ];
  const nothing = rows.length ? 'Nothing matches this filter.' : 'Your orders, bag costs and the entries you add will show here.';

  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 shadow-xs">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 mb-6">
        <div className="min-w-0 flex-1">
          <h3 className="font-serif text-2xl text-[#1C1917]">Your books</h3>
          <p className="text-[13px] text-stone-500 mt-1 max-w-3xl">
            Sales, bag costs, expenses and donations in one place{rows.length > 0 && ` (${entries(rows.length)})`}. Download a spreadsheet for your accountant at tax time.
          </p>
        </div>
        <div className="flex flex-wrap xl:flex-nowrap xl:shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setForm({ start: draftToOpen(kept, filter.tab) })}
            className="max-sm:w-full min-h-[44px] px-4 bg-[#1C1917] hover:bg-[#7A5D33] text-white rounded-xl text-[13px] font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {filter.tab === 'donation' ? <Heart size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
            <span>{filter.tab === 'donation' ? 'Add a donation' : 'Add an entry'}</span>
          </button>
          <button type="button" onClick={download} title="Download every entry as a spreadsheet, ready for tax time" className={`${QUIET_BUTTON} max-sm:flex-1 flex items-center justify-center gap-2`}>
            <Download size={14} aria-hidden="true" />
            <span>Spreadsheet</span>
          </button>
          {onRefresh && (
            <button type="button" onClick={onRefresh} title="Refresh" aria-label="Refresh your books" className={`${QUIET_BUTTON} min-w-[44px] px-0 flex items-center justify-center`}>
              <RefreshCw size={14} />
            </button>
          )}
          {expenses.length > 0 && (
            <MoreMenu
              label="More bookkeeping actions"
              testId="bookkeeping-more-menu"
              direction="down"
              items={[{ label: 'Clear all expenses', icon: <Trash2 size={14} />, danger: true, testId: 'bookkeeping-clear-expenses', onSelect: () => setIsClearing(true) }]}
            />
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <span data-testid="bookkeeping-totals-scope-label" className="text-[13px] text-stone-600">
          {isFiltered ? `Totals for ${shown.length} of ${entries(rows.length)}` : rows.length > 1 ? `Totals for all ${entries(rows.length)}` : rows.length ? 'Totals for 1 entry' : 'No entries yet'}
        </span>
        {isFiltered && (
          <button type="button" data-testid="bookkeeping-clear-filters-btn" onClick={() => change(EVERYTHING)} className={QUIET_BUTTON}>Clear filters</button>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 mb-6">
        {tiles.map(({ id, label, Icon, amount, says }) => (
          <div key={id} className={`p-4 rounded-xl bg-[#FCFAF6] border border-stone-200 ${id === 'net-profit' ? 'max-xl:order-first max-xl:col-span-2' : ''}`}>
            <div className="flex items-center justify-between text-stone-600">
              <span className="text-[13px]">{label}</span>
              <Icon size={14} aria-hidden="true" />
            </div>
            <div data-testid={`bookkeeping-total-${id}`} className={`text-2xl font-serif font-bold mt-1 ${amount < 0 ? 'text-rose-800' : 'text-stone-900'}`}>{dollars(amount)}</div>
            <div className="text-[12px] text-stone-500 mt-1 flex flex-wrap gap-x-3">{says.map((said) => <span key={said}>{said}</span>)}</div>
          </div>
        ))}
      </div>

      <div className="space-y-3 mb-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <MaterialSwitch value={filter.material} onChange={(material) => change({ material })} testId="bookkeeping-type" label="Show money from" />
          {filter.material !== 'all' && <p className="text-xs text-stone-500">Expenses and market fees aren’t split by type, so they only show under All.</p>}
          {leatherCostsFailed ? (
            <p className="text-xs text-red-700" role="alert">What your leather bags cost couldn’t be loaded, so leather profit looks too high. Reload the page to try again.</p>
          ) : filter.material === 'leather' && withoutCost > 0 && (
            <p className="text-xs text-[#92400E]" data-testid="leather-cost-missing">{withoutCost === 1 ? '1 leather sale has' : `${withoutCost} leather sales have`} no bag cost yet. Add it under Leather bags.</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1.1fr)] gap-2.5">
          <div className="relative sm:col-span-2 lg:col-span-1">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" aria-hidden="true" />
            <input
              type="text"
              data-testid="bookkeeping-search-input"
              aria-label="Search your books"
              value={filter.search}
              onChange={(e) => change({ search: e.target.value })}
              placeholder="Search name, bag or note"
              className={`${BOX} pl-9 pr-9`}
            />
            {filter.search && (
              <button type="button" onClick={() => change({ search: '' })} title="Clear the search" aria-label="Clear the search" className="absolute right-0 top-0 w-10 h-full flex items-center justify-center text-stone-500 cursor-pointer">
                <X size={14} />
              </button>
            )}
          </div>
          <select data-testid="bookkeeping-type-filter-select" aria-label="Money in or out" value={filter.money} onChange={(e) => change({ money: e.target.value as BookFilter['money'] })} className={`${BOX} sm:col-span-2 lg:col-span-1 cursor-pointer`}>
            <option value="all">Money in and out</option>
            <option value="income">Money in only</option>
            <option value="expense">Money out only</option>
          </select>
          <label className="flex items-center gap-2 text-[13px] text-stone-500">
            <span className="w-9 shrink-0 sm:w-auto">From</span>
            <input type="date" data-testid="bookkeeping-date-from-input" value={filter.from} onChange={(e) => change({ from: e.target.value })} className={BOX} />
          </label>
          <label className="flex items-center gap-2 text-[13px] text-stone-500">
            <span className="w-9 shrink-0 sm:w-auto">To</span>
            <input type="date" data-testid="bookkeeping-date-to-input" value={filter.to} onChange={(e) => change({ to: e.target.value })} className={BOX} />
          </label>
        </div>

        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div role="group" aria-label="Which entries to show" className="flex flex-wrap gap-1.5 min-w-0">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={filter.tab === tab.id}
                onClick={() => change({ tab: tab.id })}
                className={`min-h-[40px] px-3 rounded-lg text-[13px] whitespace-nowrap transition-colors cursor-pointer ${
                  filter.tab === tab.id ? 'bg-[#1C1917] text-white font-medium' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >{`${tab.label} (${rowsUnder(rows, tab.id)})`}</button>
            ))}
          </div>
          <span data-testid="bookkeeping-result-count" className="text-[13px] text-stone-500 shrink-0">
            Showing <strong className="text-stone-900">{shown.length}</strong> of {entries(rows.length)}
          </span>
        </div>
      </div>

      <div ref={listTop} className="scroll-mt-4">
        <div className="xl:hidden space-y-3" data-testid="mobile-bookkeeping-card-list">
          {!shown.length && <p className="p-6 text-center text-[13px] text-stone-500 bg-stone-50 rounded-2xl border border-stone-200">{nothing}</p>}
          {onPage.map((row) => {
            const [who, more] = whoIn(row);
            const count = Number(howManyIn(row));
            return (
              <div key={`${row.entry ? 'entry' : 'order'}_${row.id}`} data-testid={`bookkeeping-card-${row.id}`} className="p-3.5 rounded-2xl border border-stone-200 bg-[#FAF8F5]">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px] text-stone-500">{dayInWords(row.date) || 'No date'}</div>
                    <div className="text-sm font-semibold text-stone-900 break-words">{row.item}</div>
                    <div className="text-[13px] text-stone-600 break-words">{who}</div>
                    {more && <div className="text-[12px] text-stone-500 break-words">{more}</div>}
                  </div>
                  <div className="shrink-0 pt-1 flex flex-col items-end gap-1.5">
                    <Amount row={row} />
                    <KindLabel row={row} />
                    {count > 1 && <span className="text-[12px] text-stone-500">{counted(count, 'bag')}</span>}
                  </div>
                  {moreFor(row, 'mobile-bookkeeping-more')}
                </div>
                <RowSays row={row} filter={filter.material} />
              </div>
            );
          })}
        </div>

        <div className="hidden xl:block overflow-x-auto rounded-2xl border border-stone-200 bg-white">
          <table data-testid="bookkeeping-table" className="w-full min-w-[700px] text-left border-collapse">
            <thead>
              <tr className="border-b border-stone-200 text-[12px] text-stone-500 bg-stone-50/50">
                <th className="py-3 px-4 w-[115px] whitespace-nowrap font-medium">Date</th>
                <th className="py-3 px-4 font-medium">Who</th>
                <th className="py-3 px-4 w-[130px] whitespace-nowrap font-medium">Type</th>
                <th className="py-3 px-4 font-medium">Item</th>
                <th className="py-3 px-4 w-[90px] text-center whitespace-nowrap font-medium">How many</th>
                <th className="py-3 px-4 w-[110px] text-right whitespace-nowrap font-medium">Amount</th>
                <th className="py-3 px-4 w-[56px]"><span className="sr-only">More</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-[13px]">
              {!shown.length && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-stone-500">{nothing}</td>
                </tr>
              )}
              {onPage.map((row) => {
                const [who, more] = whoIn(row);
                return (
                  <tr key={`${row.entry ? 'entry' : 'order'}_${row.id}`} className="hover:bg-stone-50/80 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap text-stone-700">{dayInWords(row.date) || 'No date'}</td>
                    <td className="py-3 px-4 max-w-[220px] break-words">
                      <span className="font-semibold text-stone-900 block">{who}</span>
                      {more && <span className="text-[12px] text-stone-500 block mt-0.5">{more}</span>}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap"><KindLabel row={row} /></td>
                    <td className="py-3 px-4 max-w-[260px] break-words">
                      <div className="font-semibold text-stone-800">{row.item}</div>
                      <RowSays row={row} filter={filter.material} />
                    </td>
                    <td className="py-3 px-4 text-center text-stone-700">{howManyIn(row)}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap"><Amount row={row} /></td>
                    <td className="py-3 px-4 text-right">{moreFor(row, 'bookkeeping-row-menu')}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {pages > 1 && (
          <div data-testid="bookkeeping-pager" className="mt-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-stone-600">
            <span>Showing {(at - 1) * PAGE_SIZE + 1}&ndash;{Math.min(at * PAGE_SIZE, shown.length)} of {entries(shown.length)}</span>
            <div className="flex items-center gap-2">
              <button type="button" disabled={at <= 1} onClick={() => turnTo(at - 1)} className={QUIET_BUTTON}>Previous</button>
              <span className="px-1">Page {at} of {pages}</span>
              <button type="button" disabled={at >= pages} onClick={() => turnTo(at + 1)} className={QUIET_BUTTON}>Next</button>
            </div>
          </div>
        )}
      </div>

      {form && (
        <BookEntryForm key={form.start.id} start={form.start} entry={form.row?.entry} bags={bags} markets={markets} groups={givenAwayTo(rows)} onSave={saveEntry} onClose={closeForm} />
      )}

      {rowToDelete && (
        <AskFirst title="Delete entry" button="Delete entry" testId="confirm-delete-bookkeeping-record" onYes={() => deleteEntry(rowToDelete)} onClose={() => setRowToDelete(null)}>
          <p className="text-sm text-stone-900">Delete this entry? This can't be undone.</p>
          <div className="p-3 rounded-md bg-stone-50 border border-stone-200 flex items-start justify-between gap-3">
            <span className="min-w-0 break-words">
              <span className="block font-medium text-stone-900">{rowToDelete.item}</span>
              <span className="block">{[whoIn(rowToDelete)[0], dayInWords(rowToDelete.date)].filter(Boolean).join(', ')}</span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block font-medium text-stone-900">{dollars(rowToDelete.amount)}</span>
              <span className="block">{entryKind(rowToDelete)}</span>
            </span>
          </div>
          {gaveABag(rowToDelete.entry) && <p>This only takes it out of your books. To put the bag back in your shop, use “Undo donation” on its card instead.</p>}
        </AskFirst>
      )}

      {isClearing && (
        <AskFirst title="Clear all expenses" button="Clear all expenses" testId="confirm-clear-expenses" onYes={clearExpenses} onClose={() => setIsClearing(false)}>
          <p className="flex items-start gap-2 text-sm text-stone-900">
            <AlertTriangle size={18} className="shrink-0 mt-0.5 text-rose-700" aria-hidden="true" />
            <span>Delete everything under Other expenses? This can't be undone.</span>
          </p>
          <p>{entries(expenses.length)}, {dollars(bookTotals(expenses).expenses)} in all. Market fees and cancelled expenses go too. Sales, bag costs and donations stay.</p>
        </AskFirst>
      )}
    </div>
  );
}
