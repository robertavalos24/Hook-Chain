import re

with open("src/components/CustomerManager.tsx", "r") as f:
    content = f.read()

# 1. State
state_search = "  const [activeFilter, setActiveFilter] = useState<'all' | 'has_address' | 'repeat' | 'has_instagram'>('all');"
state_replace = """  const [activeFilter, setActiveFilter] = useState<'all' | 'has_address' | 'repeat' | 'has_instagram'>('all');
  const [sortOption, setSortOption] = useState<'newest' | 'oldest' | 'name_asc' | 'name_desc' | 'orders_desc'>('newest');"""
content = content.replace(state_search, state_replace)

# 2. Add uniqueCustomers before filteredCustomers
search_filtered = "  // Filtered customers\n  const filteredCustomers = useMemo(() => {\n    return customers.filter(c => {"
replace_filtered = """  // Deduplicated customers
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
    let result = uniqueCustomers.filter(c => {"""
content = content.replace(search_filtered, replace_filtered)

# 3. Sort logic
search_sort = """      return true;
    });
  }, [customers, searchQuery, activeFilter, ordersByCustomer]);"""
replace_sort = """      return true;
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
  }, [uniqueCustomers, searchQuery, activeFilter, sortOption, ordersByCustomer]);"""
content = content.replace(search_sort, replace_sort)


# 4. Add UI for Sort
search_ui = """      {/* Desktop Table View */}
      <div className="hidden md:block bg-white rounded-xl border border-stone-200 overflow-hidden shadow-xs">"""
replace_ui = """      {/* Sort Options */}
      <div className="flex justify-end mb-2">
        <select
          value={sortOption}
          onChange={(e) => setSortOption(e.target.value as any)}
          className="bg-white border border-stone-200 text-stone-700 text-sm rounded-lg px-3 py-1.5 outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 cursor-pointer"
        >
          <option value="newest">Sort: Newest First</option>
          <option value="oldest">Sort: Oldest First</option>
          <option value="name_asc">Sort: Name (A-Z)</option>
          <option value="name_desc">Sort: Name (Z-A)</option>
          <option value="orders_desc">Sort: Most Orders</option>
        </select>
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block bg-white rounded-xl border border-stone-200 overflow-hidden shadow-xs">"""
content = content.replace(search_ui, replace_ui)

with open("src/components/CustomerManager.tsx", "w") as f:
    f.write(content)
