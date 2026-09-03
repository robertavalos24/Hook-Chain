import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Plus, 
  MapPin, 
  Mail, 
  Phone, 
  Instagram, 
  Copy, 
  Check, 
  Edit2, 
  Trash2, 
  Download, 
  RefreshCw, 
  ShoppingBag, 
  Tag, 
  X,
  Building2,
  Calendar,
  Grid,
  List,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { useAppContext } from '../store';
import { Customer, Order } from '../types';

interface CustomerManagerProps {
  onSelectCustomerForOrder?: (customer: Customer) => void;
}

export function CustomerManager({ onSelectCustomerForOrder }: CustomerManagerProps) {
  const { 
    customers, 
    addCustomer, 
    updateCustomer, 
    deleteCustomer, 
    syncCustomersFromOrders,
    orders,
    recipes
  } = useAppContext();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'has_address' | 'repeat' | 'has_instagram'>('all');
  const [sortOption, setSortOption] = useState<'newest' | 'oldest' | 'name_asc' | 'name_desc' | 'orders_desc'>('newest');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [copiedAddressId, setCopiedAddressId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [customerToDelete, setCustomerToDelete] = useState<{id: string, name: string} | null>(null);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);
  const [selectedCustomerIdForDetails, setSelectedCustomerIdForDetails] = useState<string | null>(null);

  // Form State
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formInstagram, setFormInstagram] = useState('');
  const [formAddressLine1, setFormAddressLine1] = useState('');
  const [formAddressLine2, setFormAddressLine2] = useState('');
  const [formCity, setFormCity] = useState('');
  const [formState, setFormState] = useState('');
  const [formPostalCode, setFormPostalCode] = useState('');
  const [formCountry, setFormCountry] = useState('USA');
  const [formNotes, setFormNotes] = useState('');
  const [formTags, setFormTags] = useState('');

  // Map orders by customer name / email for quick lookup
  const ordersByCustomer = useMemo(() => {
    const map = new Map<string, Order[]>();
    orders.forEach(ord => {
      const nameKey = (ord.customerName || '').trim().toLowerCase();
      const emailKey = (ord.customerEmail || (ord.customerContact?.includes('@') ? ord.customerContact : '')).trim().toLowerCase();
      
      if (nameKey && nameKey !== 'customer') {
        const existing = map.get(nameKey) || [];
        existing.push(ord);
        map.set(nameKey, existing);
      }
      if (emailKey) {
        const existing = map.get(emailKey) || [];
        if (!existing.some(o => o.id === ord.id)) {
          existing.push(ord);
        }
        map.set(emailKey, existing);
      }
    });
    return map;
  }, [orders]);

  const getCustomerOrders = (customer: Customer): Order[] => {
    const byName = ordersByCustomer.get(customer.name.trim().toLowerCase()) || [];
    if (customer.email) {
      const byEmail = ordersByCustomer.get(customer.email.trim().toLowerCase()) || [];
      const combined = [...byName];
      byEmail.forEach(o => {
        if (!combined.some(c => c.id === o.id)) combined.push(o);
      });
      return combined;
    }
    return byName;
  };

  const getFullAddress = (c: Customer): string => {
    if (c.shippingAddress && c.shippingAddress.trim()) {
      return c.shippingAddress.trim();
    }
    const parts = [
      c.addressLine1,
      c.addressLine2,
      [c.city, c.state, c.postalCode].filter(Boolean).join(' '),
      c.country !== 'USA' ? c.country : ''
    ].filter(Boolean);
    return parts.join(', ');
  };

  const handleCopyAddress = (c: Customer) => {
    const addr = getFullAddress(c);
    if (!addr) return;
    const formatted = `${c.name}\n${addr}`;
    navigator.clipboard.writeText(formatted);
    setCopiedAddressId(c.id);
    setTimeout(() => setCopiedAddressId(null), 2500);
  };

  const handleOpenAddModal = () => {
    setEditingCustomer(null);
    setFormName('');
    setFormEmail('');
    setFormPhone('');
    setFormInstagram('');
    setFormAddressLine1('');
    setFormAddressLine2('');
    setFormCity('');
    setFormState('');
    setFormPostalCode('');
    setFormCountry('USA');
    setFormNotes('');
    setFormTags('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (c: Customer) => {
    setEditingCustomer(c);
    setFormName(c.name || '');
    setFormEmail(c.email || '');
    setFormPhone(c.phone || '');
    setFormInstagram(c.instagram || '');
    setFormAddressLine1(c.addressLine1 || c.shippingAddress || '');
    setFormAddressLine2(c.addressLine2 || '');
    setFormCity(c.city || '');
    setFormState(c.state || '');
    setFormPostalCode(c.postalCode || '');
    setFormCountry(c.country || 'USA');
    setFormNotes(c.notes || '');
    setFormTags(c.tags ? c.tags.join(', ') : '');
    setIsModalOpen(true);
  };

  const handleSaveCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;

    // Compose formatted shippingAddress
    const addressParts = [
      formAddressLine1.trim(),
      formAddressLine2.trim(),
      [formCity.trim(), formState.trim(), formPostalCode.trim()].filter(Boolean).join(' '),
      formCountry.trim() !== 'USA' && formCountry.trim() ? formCountry.trim() : ''
    ].filter(Boolean);
    const fullShippingAddress = addressParts.join(', ');

    const parsedTags = formTags
      .split(',')
      .map(t => t.trim())
      .filter(Boolean);

    const payload = {
      name: formName.trim(),
      email: formEmail.trim() || undefined,
      phone: formPhone.trim() || undefined,
      instagram: formInstagram.trim().replace(/^@/, '') || undefined,
      shippingAddress: fullShippingAddress,
      addressLine1: formAddressLine1.trim() || undefined,
      addressLine2: formAddressLine2.trim() || undefined,
      city: formCity.trim() || undefined,
      state: formState.trim() || undefined,
      postalCode: formPostalCode.trim() || undefined,
      country: formCountry.trim() || 'USA',
      notes: formNotes.trim() || undefined,
      tags: parsedTags.length > 0 ? parsedTags : undefined
    };

    if (editingCustomer) {
      updateCustomer(editingCustomer.id, payload);
    } else {
      addCustomer(payload);
    }

    setIsModalOpen(false);
  };

  const handleDelete = (id: string, name: string) => {
    setCustomerToDelete({ id, name });
  };

  const handleSyncOrders = () => {
    const res = syncCustomersFromOrders();
    setSyncFeedback(`Directory updated! Added ${res.addedCount} new client(s) and enriched ${res.updatedCount} address(es).`);
    setTimeout(() => setSyncFeedback(null), 4000);
  };

  const handleExportCsv = () => {
    if (customers.length === 0) return;
    const headers = ['Client ID', 'Name', 'Email', 'Phone', 'Instagram', 'Shipping Address', 'City', 'State', 'ZIP', 'Country', 'Tags', 'Notes', 'Created At'];
    const rows = customers.map(c => [
      c.id,
      `"${(c.name || '').replace(/"/g, '""')}"`,
      `"${(c.email || '').replace(/"/g, '""')}"`,
      `"${(c.phone || '').replace(/"/g, '""')}"`,
      `"${(c.instagram || '').replace(/"/g, '""')}"`,
      `"${(getFullAddress(c) || '').replace(/"/g, '""')}"`,
      `"${(c.city || '').replace(/"/g, '""')}"`,
      `"${(c.state || '').replace(/"/g, '""')}"`,
      `"${(c.postalCode || '').replace(/"/g, '""')}"`,
      `"${(c.country || 'USA').replace(/"/g, '""')}"`,
      `"${(c.tags ? c.tags.join(', ') : '').replace(/"/g, '""')}"`,
      `"${(c.notes || '').replace(/"/g, '""')}"`,
      c.createdAt || ''
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `hook-and-chain-clients-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Deduplicated customers
  const uniqueCustomers = useMemo(() => {
    const map = new Map<string, Customer>();
    [...customers].reverse().forEach(c => {
      const key = (c.email || c.name).toLowerCase().trim();
      if (map.has(key)) {
        const existing = map.get(key)!;
        if (!existing.email && c.email) existing.email = c.email;
        if (!existing.phone && c.phone) existing.phone = c.phone;
        if (!existing.instagram && c.instagram) existing.instagram = c.instagram;
        if (!existing.shippingAddress && c.shippingAddress) existing.shippingAddress = c.shippingAddress;
        if (!existing.notes && c.notes) existing.notes = c.notes;
        if (c.tags) {
          existing.tags = Array.from(new Set([...(existing.tags || []), ...c.tags]));
        }
      } else {
        map.set(key, { ...c });
      }
    });
    return Array.from(map.values()).reverse();
  }, [customers]);

  // Filtered customers
  const filteredCustomers = useMemo(() => {
    let result = uniqueCustomers.filter(c => {
      // Search matching
      const q = searchQuery.toLowerCase().trim();
      const addr = getFullAddress(c).toLowerCase();
      const matchesSearch = !q || 
        c.name.toLowerCase().includes(q) ||
        (c.email && c.email.toLowerCase().includes(q)) ||
        (c.phone && c.phone.toLowerCase().includes(q)) ||
        (c.instagram && c.instagram.toLowerCase().includes(q)) ||
        addr.includes(q) ||
        (c.notes && c.notes.toLowerCase().includes(q));

      if (!matchesSearch) return false;

      // Filter tabs
      if (activeFilter === 'has_address') {
        return !!getFullAddress(c);
      }
      if (activeFilter === 'repeat') {
        const ords = getCustomerOrders(c);
        return ords.length >= 2;
      }
      if (activeFilter === 'has_instagram') {
        return !!c.instagram;
      }

      return true;
    });

    // Sorting
    result.sort((a, b) => {
      switch (sortOption) {
        case 'name_asc':
          return (a.name || '').localeCompare(b.name || '');
        case 'name_desc':
          return (b.name || '').localeCompare(a.name || '');
        case 'oldest':
          return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
        case 'orders_desc':
          return getCustomerOrders(b).length - getCustomerOrders(a).length;
        case 'newest':
        default:
          return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      }
    });

    return result;
  }, [uniqueCustomers, searchQuery, activeFilter, sortOption, ordersByCustomer]);

  // Quick stats
  const totalClients = uniqueCustomers.length;
  const clientsWithAddress = uniqueCustomers.filter(c => !!getFullAddress(c)).length;
  const repeatClients = uniqueCustomers.filter(c => getCustomerOrders(c).length >= 2).length;

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Top Header Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-serif text-stone-900 tracking-tight">Client Directory</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
              {totalClients} Clients
            </span>
          </div>
          <p className="text-sm text-stone-600 mt-1">
            Store shipping addresses, contact info, and past orders for fast order processing and shipping label generation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            onClick={handleSyncOrders}
            title="Scan past orders and auto-import client names and shipping addresses"
            className="flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium rounded-lg bg-stone-100 text-stone-700 hover:bg-stone-200 active:scale-95 transition-all border border-stone-300 shadow-xs cursor-pointer"
          >
            <RefreshCw size={15} />
            <span>Sync from Orders</span>
          </button>
          
          <button
            onClick={handleExportCsv}
            disabled={customers.length === 0}
            title="Export full client address directory to CSV"
            className="flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium rounded-lg bg-stone-100 text-stone-700 hover:bg-stone-200 active:scale-95 transition-all border border-stone-300 shadow-xs disabled:opacity-50 cursor-pointer"
          >
            <Download size={15} />
            <span>Export CSV</span>
          </button>

          <button
            onClick={handleOpenAddModal}
            className="flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-amber-700 hover:bg-amber-800 text-white shadow-xs active:scale-95 transition-all cursor-pointer"
          >
            <Plus size={16} />
            <span>Add Client</span>
          </button>
        </div>
      </div>

      {/* Sync feedback notification banner */}
      {syncFeedback && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-sm flex items-center justify-between animate-fadeIn">
          <div className="flex items-center gap-2">
            <Check size={16} className="text-emerald-600" />
            <span>{syncFeedback}</span>
          </div>
          <button onClick={() => setSyncFeedback(null)} className="text-emerald-600 hover:text-emerald-800">
            <X size={16} />
          </button>
        </div>
      )}

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="p-4 bg-white rounded-xl border border-stone-200 shadow-xs">
          <p className="text-xs font-medium text-stone-500 uppercase tracking-wider">Total Saved Clients</p>
          <p className="text-2xl font-bold text-stone-900 mt-1">{totalClients}</p>
          <p className="text-xs text-stone-400 mt-0.5">Directory records</p>
        </div>

        <div className="p-4 bg-white rounded-xl border border-stone-200 shadow-xs">
          <p className="text-xs font-medium text-stone-500 uppercase tracking-wider">With Shipping Address</p>
          <div className="flex items-baseline gap-2 mt-1">
            <p className="text-2xl font-bold text-amber-800">{clientsWithAddress}</p>
            <span className="text-xs text-stone-500">
              ({totalClients > 0 ? Math.round((clientsWithAddress / totalClients) * 100) : 0}%)
            </span>
          </div>
          <p className="text-xs text-stone-400 mt-0.5">Ready for label creation</p>
        </div>

        <div className="p-4 bg-white rounded-xl border border-stone-200 shadow-xs col-span-2 sm:col-span-1">
          <p className="text-xs font-medium text-stone-500 uppercase tracking-wider">Repeat Buyers</p>
          <p className="text-2xl font-bold text-stone-900 mt-1">{repeatClients}</p>
          <p className="text-xs text-stone-400 mt-0.5">2+ custom orders placed</p>
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-stone-200 shadow-xs">
        {/* Search input */}
        <div className="relative flex-1">
          <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by client name, email, phone, city, address..."
            className="w-full pl-9 pr-8 py-2 text-sm bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600 focus:bg-white transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Filter tags */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0">
          <button
            onClick={() => setActiveFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              activeFilter === 'all'
                ? 'bg-amber-800 text-white'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            All ({uniqueCustomers.length})
          </button>
          <button
            onClick={() => setActiveFilter('has_address')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              activeFilter === 'has_address'
                ? 'bg-amber-800 text-white'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            Has Address ({clientsWithAddress})
          </button>
          <button
            onClick={() => setActiveFilter('repeat')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              activeFilter === 'repeat'
                ? 'bg-amber-800 text-white'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            Repeat Buyers ({repeatClients})
          </button>
          <button
            onClick={() => setActiveFilter('has_instagram')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              activeFilter === 'has_instagram'
                ? 'bg-amber-800 text-white'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            Instagram
          </button>

          {/* View toggle */}
          <div className="hidden sm:flex items-center ml-2 pl-2 border-l border-stone-200 gap-1">
            <button
              onClick={() => setViewMode('cards')}
              className={`p-1.5 rounded-md ${viewMode === 'cards' ? 'bg-stone-200 text-stone-800' : 'text-stone-400 hover:text-stone-700'}`}
              title="Cards View"
            >
              <Grid size={16} />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-md ${viewMode === 'table' ? 'bg-stone-200 text-stone-800' : 'text-stone-400 hover:text-stone-700'}`}
              title="Table View"
            >
              <List size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area: Directory Cards or Table */}
      {filteredCustomers.length === 0 ? (
        <div className="bg-white rounded-xl border border-stone-200 p-12 text-center shadow-xs">
          <Building2 size={42} className="mx-auto text-stone-300 mb-3" />
          <h3 className="text-base font-semibold text-stone-800">No client records found</h3>
          <p className="text-sm text-stone-500 max-w-sm mx-auto mt-1">
            {searchQuery
              ? `No clients matched "${searchQuery}". Try clearing your search.`
              : 'Add your first customer shipping address or click "Sync from Orders" to automatically pull clients from past orders.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="px-4 py-2 text-sm bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg font-medium cursor-pointer"
              >
                Clear Search
              </button>
            )}
            <button
              onClick={handleSyncOrders}
              className="px-4 py-2 text-sm bg-stone-800 hover:bg-stone-900 text-white rounded-lg font-medium cursor-pointer"
            >
              Sync from Past Orders
            </button>
            <button
              onClick={handleOpenAddModal}
              className="px-4 py-2 text-sm bg-amber-700 hover:bg-amber-800 text-white rounded-lg font-medium cursor-pointer"
            >
              Add Client Manually
            </button>
          </div>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCustomers.map(customer => {
            const customerOrders = getCustomerOrders(customer);
            const address = getFullAddress(customer);
            const isCopied = copiedAddressId === customer.id;

            return (
              <div 
                key={customer.id} 
                className="bg-white rounded-xl border border-stone-200 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between overflow-hidden"
              >
                <div className="p-5 space-y-4">
                  {/* Top Client Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-900 border border-amber-200 font-bold flex items-center justify-center text-sm shrink-0">
                        {customer.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-stone-900 text-base truncate leading-tight">
                          {customer.name}
                        </h3>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {customerOrders.length > 0 ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                              <ShoppingBag size={11} />
                              {customerOrders.length} {customerOrders.length === 1 ? 'order' : 'orders'}
                            </span>
                          ) : (
                            <span className="text-[11px] text-stone-400">0 orders</span>
                          )}
                          {customerOrders.length >= 2 && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-purple-700 bg-purple-50 border border-purple-200 px-1.5 py-0.5 rounded">
                              <Sparkles size={10} /> Repeat VIP
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handleOpenEditModal(customer)}
                        className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-md transition-colors cursor-pointer"
                        title="Edit client"
                      >
                        <Edit2 size={15} />
                      </button>
                      <button
                        onClick={() => handleDelete(customer.id, customer.name)}
                        className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                        title="Delete client"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Contact Methods */}
                  <div className="space-y-1.5 text-xs text-stone-600 border-t border-stone-100 pt-3">
                    {customer.email && (
                      <div className="flex items-center gap-2 truncate">
                        <Mail size={13} className="text-stone-400 shrink-0" />
                        <a 
                          href={`mailto:${customer.email}`} 
                          className="hover:text-amber-800 hover:underline truncate"
                        >
                          {customer.email}
                        </a>
                      </div>
                    )}
                    {customer.phone && (
                      <div className="flex items-center gap-2 truncate">
                        <Phone size={13} className="text-stone-400 shrink-0" />
                        <a 
                          href={`tel:${customer.phone}`} 
                          className="hover:text-amber-800 hover:underline"
                        >
                          {customer.phone}
                        </a>
                      </div>
                    )}
                    {customer.instagram && (
                      <div className="flex items-center gap-2 truncate">
                        <Instagram size={13} className="text-pink-500 shrink-0" />
                        <span className="font-medium text-pink-700">@{customer.instagram}</span>
                      </div>
                    )}
                  </div>

                  {/* Shipping Address Container with one-click copy */}
                  <div className="bg-stone-50 p-3 rounded-lg border border-stone-200/80">
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-700">
                        <MapPin size={13} className="text-amber-700" />
                        <span>Shipping Address</span>
                      </div>
                      {address && (
                        <button
                          onClick={() => handleCopyAddress(customer)}
                          className={`flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded transition-all cursor-pointer ${
                            isCopied 
                              ? 'bg-emerald-100 text-emerald-800 font-semibold' 
                              : 'bg-white hover:bg-stone-200 text-stone-700 border border-stone-200 shadow-2xs'
                          }`}
                          title="Copy formatted shipping address for postal labels"
                        >
                          {isCopied ? (
                            <>
                              <Check size={11} className="text-emerald-700" />
                              <span>Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy size={11} />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    {address ? (
                      <p className="text-xs text-stone-700 leading-relaxed font-sans select-all">
                        {address}
                      </p>
                    ) : (
                      <div className="text-xs text-stone-400 italic flex items-center justify-between">
                        <span>No shipping address saved</span>
                        <button
                          onClick={() => handleOpenEditModal(customer)}
                          className="text-[11px] text-amber-700 font-medium hover:underline not-italic cursor-pointer"
                        >
                          + Add Address
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Notes & Tags */}
                  {(customer.notes || (customer.tags && customer.tags.length > 0)) && (
                    <div className="space-y-1.5 pt-1">
                      {customer.notes && (
                        <p className="text-xs text-stone-500 bg-amber-50/50 p-2 rounded border border-amber-100/70 italic">
                          "{customer.notes}"
                        </p>
                      )}
                      {customer.tags && customer.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {customer.tags.map((tag, i) => (
                            <span 
                              key={i} 
                              className="text-[10px] px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 border border-stone-200"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Bottom Quick Action Footer */}
                <div className="px-5 py-3 bg-stone-50/80 border-t border-stone-100 flex items-center justify-between text-xs">
                  <span className="text-[11px] text-stone-400">
                    Added {customer.createdAt ? new Date(customer.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' }) : 'recently'}
                  </span>

                  {onSelectCustomerForOrder ? (
                    <button
                      onClick={() => onSelectCustomerForOrder(customer)}
                      className="inline-flex items-center gap-1 font-semibold text-amber-800 hover:text-amber-900 cursor-pointer"
                    >
                      <span>Use in Order</span>
                      <ArrowRight size={13} />
                    </button>
                  ) : (
                    <button
                      onClick={() => setSelectedCustomerIdForDetails(selectedCustomerIdForDetails === customer.id ? null : customer.id)}
                      className="text-stone-600 hover:text-stone-900 font-medium cursor-pointer"
                    >
                      {customerOrders.length > 0 ? `${customerOrders.length} orders history` : 'Details'}
                    </button>
                  )}
                </div>

                {/* Expandable Order History Drawer */}
                {selectedCustomerIdForDetails === customer.id && (
                  <div className="p-4 bg-stone-100 border-t border-stone-200 space-y-2 text-xs">
                    <p className="font-semibold text-stone-800">Recent Orders for {customer.name}:</p>
                    {customerOrders.length === 0 ? (
                      <p className="text-stone-500 italic">No orders logged under this client yet.</p>
                    ) : (
                      <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                        {customerOrders.map(o => {
                          const r = recipes.find(rec => rec.id === o.recipeId);
                          const bagName = r?.name || o.yarnColorName || 'Handcrafted Bag';
                          return (
                            <div key={o.id} className="p-2 bg-white rounded border border-stone-200 flex items-center justify-between gap-2">
                              <div>
                                <p className="font-medium text-stone-800">{bagName}</p>
                                <p className="text-[10px] text-stone-400">
                                  {o.id.slice(-6).toUpperCase()} • {o.date ? new Date(o.date).toLocaleDateString() : ''}
                                </p>
                              </div>
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-stone-100 text-stone-700">
                                {o.status}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <div className="bg-white rounded-xl border border-stone-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 text-xs font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Client Name</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Shipping Address</th>
                  <th className="py-3 px-4 text-center">Orders</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredCustomers.map(customer => {
                  const customerOrders = getCustomerOrders(customer);
                  const address = getFullAddress(customer);
                  const isCopied = copiedAddressId === customer.id;

                  return (
                    <tr key={customer.id} className="hover:bg-stone-50/70 transition-colors">
                      <td className="py-3.5 px-4 font-medium text-stone-900 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-900 border border-amber-200 font-bold flex items-center justify-center text-xs shrink-0">
                            {customer.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <span className="font-medium text-stone-900">{customer.name}</span>
                            {customer.tags && customer.tags.length > 0 && (
                              <div className="flex items-center gap-1 mt-0.5">
                                {customer.tags.slice(0, 2).map((t, idx) => (
                                  <span key={idx} className="text-[9px] bg-stone-100 text-stone-600 px-1 py-0.2 rounded">
                                    #{t}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-xs text-stone-600">
                        <div className="space-y-0.5">
                          {customer.email && <p className="truncate max-w-xs">{customer.email}</p>}
                          {customer.phone && <p className="text-stone-500">{customer.phone}</p>}
                          {customer.instagram && <p className="text-pink-600 font-medium">@{customer.instagram}</p>}
                          {!customer.email && !customer.phone && !customer.instagram && (
                            <span className="text-stone-400 italic">—</span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-xs text-stone-700">
                        {address ? (
                          <div className="flex items-center gap-2 max-w-sm">
                            <span className="truncate">{address}</span>
                            <button
                              onClick={() => handleCopyAddress(customer)}
                              className={`shrink-0 p-1 rounded transition-colors cursor-pointer ${
                                isCopied ? 'bg-emerald-100 text-emerald-800' : 'hover:bg-stone-200 text-stone-400'
                              }`}
                              title="Copy shipping address"
                            >
                              {isCopied ? <Check size={13} /> : <Copy size={13} />}
                            </button>
                          </div>
                        ) : (
                          <span className="text-stone-400 italic">No address saved</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${
                          customerOrders.length >= 2 
                            ? 'bg-purple-100 text-purple-800' 
                            : customerOrders.length === 1 
                              ? 'bg-amber-100 text-amber-800' 
                              : 'bg-stone-100 text-stone-500'
                        }`}>
                          {customerOrders.length}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {onSelectCustomerForOrder && (
                            <button
                              onClick={() => onSelectCustomerForOrder(customer)}
                              className="px-2.5 py-1 text-xs font-semibold bg-amber-100 text-amber-900 hover:bg-amber-200 rounded cursor-pointer mr-1"
                            >
                              Select
                            </button>
                          )}
                          <button
                            onClick={() => handleOpenEditModal(customer)}
                            className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded transition-colors cursor-pointer"
                            title="Edit"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            onClick={() => handleDelete(customer.id, customer.name)}
                            className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Customer Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-stone-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 border-b border-stone-200 bg-stone-50/60 sticky top-0 bg-white z-10">
              <div>
                <h3 className="font-serif text-xl font-bold text-stone-900">
                  {editingCustomer ? 'Edit Client Record' : 'Add New Client'}
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Save contact information and shipping addresses for future orders.
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleSaveCustomer} className="p-5 space-y-4">
              {/* Client Name */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1">
                  Client Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Eleanor Vance"
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600"
                />
              </div>

              {/* Contact Information */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="client@example.com"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="(555) 000-0000"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1">
                  Instagram Handle
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 text-sm font-medium">@</span>
                  <input
                    type="text"
                    value={formInstagram}
                    onChange={(e) => setFormInstagram(e.target.value)}
                    placeholder="username"
                    className="w-full pl-7 pr-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600"
                  />
                </div>
              </div>

              {/* Shipping Address Section */}
              <div className="pt-2 border-t border-stone-200">
                <div className="flex items-center gap-1.5 mb-2">
                  <MapPin size={15} className="text-amber-700" />
                  <span className="text-xs font-bold text-stone-800 uppercase tracking-wider">
                    Shipping & Delivery Address
                  </span>
                </div>

                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-stone-600 mb-0.5">
                      Street Address (Line 1)
                    </label>
                    <input
                      type="text"
                      value={formAddressLine1}
                      onChange={(e) => setFormAddressLine1(e.target.value)}
                      placeholder="123 Main St"
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-stone-600 mb-0.5">
                      Apt, Suite, Unit (Line 2 - Optional)
                    </label>
                    <input
                      type="text"
                      value={formAddressLine2}
                      onChange={(e) => setFormAddressLine2(e.target.value)}
                      placeholder="Apt 4B"
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600"
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <div className="col-span-2 sm:col-span-1">
                      <label className="block text-[11px] font-medium text-stone-600 mb-0.5">
                        City
                      </label>
                      <input
                        type="text"
                        value={formCity}
                        onChange={(e) => setFormCity(e.target.value)}
                        placeholder="Los Angeles"
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-stone-600 mb-0.5">
                        State / Prov
                      </label>
                      <input
                        type="text"
                        value={formState}
                        onChange={(e) => setFormState(e.target.value)}
                        placeholder="CA"
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-stone-600 mb-0.5">
                        ZIP / Postal Code
                      </label>
                      <input
                        type="text"
                        value={formPostalCode}
                        onChange={(e) => setFormPostalCode(e.target.value)}
                        placeholder="90001"
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-stone-600 mb-0.5">
                      Country
                    </label>
                    <input
                      type="text"
                      value={formCountry}
                      onChange={(e) => setFormCountry(e.target.value)}
                      placeholder="USA"
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600"
                    />
                  </div>
                </div>
              </div>

              {/* Notes & Tags */}
              <div className="pt-2 border-t border-stone-200 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1">
                    Special Notes & Preferences
                  </label>
                  <textarea
                    rows={2}
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="e.g. Prefers eco packaging, custom strap length +2 inches, gift orders..."
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600 resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1">
                    Tags (Comma separated)
                  </label>
                  <input
                    type="text"
                    value={formTags}
                    onChange={(e) => setFormTags(e.target.value)}
                    placeholder="VIP, Local Pickup, Wholesale, Repeat"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600"
                  />
                </div>
              </div>

              {/* Modal Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-stone-600 hover:text-stone-800 rounded-lg hover:bg-stone-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg shadow-xs active:scale-95 transition-all cursor-pointer"
                >
                  {editingCustomer ? 'Save Changes' : 'Create Client'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {customerToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/50 backdrop-blur-sm z-[100]">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden flex flex-col p-6 animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-lg font-bold text-stone-900 mb-2">Delete Client</h3>
            <p className="text-sm text-stone-600 mb-6">
              Are you sure you want to remove <strong>{customerToDelete.name}</strong> from your directory? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setCustomerToDelete(null)}
                className="px-4 py-2 text-sm font-medium text-stone-600 hover:text-stone-800 rounded-lg hover:bg-stone-100 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteCustomer(customerToDelete.id);
                  setCustomerToDelete(null);
                }}
                className="px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-sm transition-colors"
              >
                Delete Client
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
