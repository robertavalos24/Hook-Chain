const fs = require('fs');
let code = fs.readFileSync('src/components/Orders.tsx', 'utf8');
code = code.replace(/\{!editingId && \([\s\S]*?Auto-deducts yarn skeins & materials[\s\S]*?\)\]/g, `<span className="text-xs text-stone-500 bg-stone-100 px-3 py-1 rounded-full">
                Auto-deducts yarn skeins & materials
              </span>`);

code = code.replace(/\{!editingId && \(\n\s+<span className="text-xs text-stone-500 bg-stone-100 px-3 py-1 rounded-full">\n\s+Auto-deducts yarn skeins & materials\n\s+<\/span>\n\s+\)\}/g, `<span className="text-xs text-stone-500 bg-stone-100 px-3 py-1 rounded-full">
                Auto-deducts yarn skeins & materials
              </span>`);
              
code = code.replace(/if \(editingId === orderToDelete.id\) \{\n\s+resetForm\(\);\n\s+\}/, `if (simpleEditOrder && simpleEditOrder.id === orderToDelete.id) {
                        setSimpleEditOrder(null);
                      }`);              
fs.writeFileSync('src/components/Orders.tsx', code);
