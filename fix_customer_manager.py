import re

with open("src/components/CustomerManager.tsx", "r") as f:
    content = f.read()

# Add sort state
state_search = r"  const \[activeFilter, setActiveFilter\] = useState<'all' \| 'has_address' \| 'repeat' \| 'has_instagram'>\('all'\);"
state_replace = """  const [activeFilter, setActiveFilter] = useState<'all' | 'has_address' | 'repeat' | 'has_instagram'>('all');
  const [sortOption, setSortOption] = useState<'newest' | 'oldest' | 'name_asc' | 'name_desc' | 'orders_desc'>('newest');"""
content = re.sub(state_search, state_replace, content)

# Modify filtering logic
filter_search = r"  // Filtered customers\n  const filteredCustomers = useMemo\(\(\) => \{\n    return customers\.filter\(c => \{"
filter_replace = """  // Deduplicated customers
  const uniqueCustomers = useMemo(() => {
    const map = new Map<string, Customer>();
    [...customers].reverse().forEach(c => {
      const key = c.email ? c.email.toLowerCase().trim() : c.name.toLowerCase().trim();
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
content = content.replace(filter_search, filter_replace)

# Modify the end of the filtering useMemo to sort the result
sort_search = r"      return true;\n    \}\);\n  \}, \[customers, searchQuery, activeFilter, ordersByCustomer\]\);"
sort_replace = """      return true;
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
  }, [uniqueCustomers, searchQuery, activeFilter, sortOption, getCustomerOrders]);"""
content = content.replace(sort_search, sort_replace)

# Modify stats to use uniqueCustomers
stats_search = r"  // Quick stats\n  const totalClients = customers\.length;\n  const clientsWithAddress = customers\.filter\(c => !!getFullAddress\(c\)\)\.length;\n  const repeatClients = customers\.filter\(c => getCustomerOrders\(c\)\.length >= 2\)\.length;"
stats_replace = """  // Quick stats
  const totalClients = uniqueCustomers.length;
  const clientsWithAddress = uniqueCustomers.filter(c => !!getFullAddress(c)).length;
  const repeatClients = uniqueCustomers.filter(c => getCustomerOrders(c).length >= 2).length;"""
content = re.sub(stats_search, stats_replace, content)

# Modify header filters (the tabs)
tabs_search = r"            All \(\{customers\.length\}\)"
tabs_replace = """            All ({uniqueCustomers.length})"""
content = re.sub(tabs_search, tabs_replace, content)

# Add sort dropdown before the table
ui_search = r"      \{\/\* Desktop Table View \*\/\}"
ui_replace = """      {/* Sort Options */}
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

      {/* Desktop Table View */}"""
content = content.replace(ui_search, ui_replace)


with open("src/components/CustomerManager.tsx", "w") as f:
    f.write(content)
