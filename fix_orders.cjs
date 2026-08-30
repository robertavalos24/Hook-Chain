const fs = require('fs');
let text = fs.readFileSync('src/components/Orders.tsx', 'utf8');

// Replacements
text = text.replace(/Completed \(Oldest First\)/g, 'Unpaid/Paid (Oldest First)');
text = text.replace(/Completed \(Newest First\)/g, 'Unpaid/Paid (Newest First)');
text = text.replace(/Crocheting → Placed → Completed/g, 'Crocheting → Placed → Unpaid/Paid');
text = text.replace(/Completed → Placed → Crocheting/g, 'Paid/Unpaid → Placed → Crocheting');

text = text.replace(/'Completed': 3/g, '');
text = text.replace(/Completed at the bottom \(3\)/g, 'Unpaid/Paid at the bottom (3,4)');

text = text.replace(/completed: orders\.filter\(o => o\.status === 'Completed'\)\.length,/, '');

text = text.replace(/} else if \(newStatus === 'Completed'\) \{\n      setSortToastMessage\(`✓ Order marked as Completed!`\);\n    /g, '');

text = text.replace(/<button\n              onClick=\{\(\) => setStatusFilter\('Completed'\)\}\n              className=\{\`px-3 py-1\.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer \$\{\n                statusFilter === 'Completed'\n                  \? 'bg-emerald-700 text-white shadow-xs'\n                  : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'\n              \}\`\}\n            >\n              Completed \(\{orderCounts\.completed\}\)\n            <\/button>/g, '');

text = text.replace(/order\.status === 'Completed' \|\| /g, '');

text = text.replace(/<option value="Completed">Completed<\/option>/g, '');

fs.writeFileSync('src/components/Orders.tsx', text);
