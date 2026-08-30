import fs from 'fs';

let code = fs.readFileSync('src/components/Orders.tsx', 'utf8');

// 1. Update status filter state type to include new statuses
// Wait, the status filter type is already `OrderStatus | 'all'`
// but let's make sure.

// 2. Update orderCounts
const countsSearch = `    return {
      all: orders.length,
      placed: orders.filter(o => o.status === 'Placed').length,
      crocheting: orders.filter(o => o.status === 'Crocheting' || (o.status as any) === 'In Progress').length,
      completed: orders.filter(o => o.status === 'Completed').length,
    };`;
const countsReplace = `    return {
      all: orders.length,
      placed: orders.filter(o => o.status === 'Placed').length,
      crocheting: orders.filter(o => o.status === 'Crocheting' || (o.status as any) === 'In Progress').length,
      completed: orders.filter(o => o.status === 'Completed').length,
      paidComplete: orders.filter(o => o.status === 'Paid & Complete').length,
      unpaidComplete: orders.filter(o => o.status === 'Unpaid & Complete').length,
    };`;
code = code.replace(countsSearch, countsReplace);

// 3. Update tabs
const tabsSearch = `            <button
              onClick={() => setStatusFilter('Completed')}
              className={\`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer \${
                statusFilter === 'Completed'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              }\`}
            >
              Completed ({orderCounts.completed})
            </button>`;
const tabsReplace = `            <button
              onClick={() => setStatusFilter('Completed')}
              className={\`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer \${
                statusFilter === 'Completed'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              }\`}
            >
              Completed ({orderCounts.completed})
            </button>
            <button
              onClick={() => setStatusFilter('Paid & Complete')}
              className={\`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer \${
                statusFilter === 'Paid & Complete'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              }\`}
            >
              Paid & Complete ({orderCounts.paidComplete})
            </button>
            <button
              onClick={() => setStatusFilter('Unpaid & Complete')}
              className={\`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer \${
                statusFilter === 'Unpaid & Complete'
                  ? 'bg-rose-700 text-white shadow-xs'
                  : 'bg-rose-50 text-rose-800 hover:bg-rose-100'
              }\`}
            >
              Unpaid & Complete ({orderCounts.unpaidComplete})
            </button>`;
code = code.replace(tabsSearch, tabsReplace);

// 4. Update table row select colors
const selectClassSearch = `                        className={\`text-xs font-semibold rounded-full px-3 py-1.5 border cursor-pointer outline-none focus:ring-2 focus:ring-stone-300 transition-colors shadow-2xs \${
                          order.status === 'Completed'
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                            : order.status === 'Crocheting' || (order.status as any) === 'In Progress'
                            ? 'bg-amber-100 text-amber-900 border-amber-300 font-semibold'
                            : 'bg-stone-100 text-stone-800 border-stone-200'
                        }\`}`;
const selectClassReplace = `                        className={\`text-xs font-semibold rounded-full px-3 py-1.5 border cursor-pointer outline-none focus:ring-2 focus:ring-stone-300 transition-colors shadow-2xs \${
                          order.status === 'Completed' || order.status === 'Paid & Complete'
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                            : order.status === 'Unpaid & Complete'
                            ? 'bg-rose-100 text-rose-800 border-rose-200'
                            : order.status === 'Crocheting' || (order.status as any) === 'In Progress'
                            ? 'bg-amber-100 text-amber-900 border-amber-300 font-semibold'
                            : 'bg-stone-100 text-stone-800 border-stone-200'
                        }\`}`;
code = code.replace(selectClassSearch, selectClassReplace);

// 5. Update options
const optionsSearch = `                        <option value="Placed">Placed</option>
                        <option value="Crocheting">🧶 Crocheting</option>
                        <option value="Completed">Completed</option>
                      </select>`;
const optionsReplace = `                        <option value="Placed">Placed</option>
                        <option value="Crocheting">🧶 Crocheting</option>
                        <option value="Completed">Completed</option>
                        <option value="Paid & Complete">Paid & Complete</option>
                        <option value="Unpaid & Complete">Unpaid & Complete</option>
                      </select>`;
code = code.replace(optionsSearch, optionsReplace);

// 6. Fix sorting weights
const weightSearch1 = `        const statusWeight: Record<string, number> = {
          'Crocheting': 1,
          'In Progress': 1,
          'Placed': 2,
          'Completed': 3
        };`;
const weightReplace1 = `        const statusWeight: Record<string, number> = {
          'Crocheting': 1,
          'In Progress': 1,
          'Placed': 2,
          'Completed': 3,
          'Unpaid & Complete': 3,
          'Paid & Complete': 4
        };`;
code = code.replace(weightSearch1, weightReplace1);

const weightSearch2 = `        const statusWeight: Record<string, number> = {
          'Crocheting': 1,
          'In Progress': 1,
          'Placed': 2,
          'Completed': 3
        };`;
code = code.replace(weightSearch2, weightReplace1); // there are two instances of sorting weights

// 7. Fix sort toast messages in handleStatusChange
const statusChangeSearch = `    } else if (newStatus === 'Completed') {
      setSortToastMessage(\`✓ Order marked as Completed!\`);`;
const statusChangeReplace = `    } else if (newStatus === 'Completed') {
      setSortToastMessage(\`✓ Order marked as Completed!\`);
    } else if (newStatus === 'Paid & Complete') {
      setSortToastMessage(\`✓ Order marked as Paid & Complete!\`);
    } else if (newStatus === 'Unpaid & Complete') {
      setSortToastMessage(\`✓ Order marked as Unpaid & Complete!\`);`;
code = code.replace(statusChangeSearch, statusChangeReplace);

fs.writeFileSync('src/components/Orders.tsx', code);
