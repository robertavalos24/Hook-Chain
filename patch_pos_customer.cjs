const fs = require('fs');
let code = fs.readFileSync('src/MarketsRegisterManager.tsx', 'utf8');

code = code.replace(
  '<div className="space-y-2 mt-3">\n              <input type="text" value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="Customer Name (optional)" className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-bold text-stone-900 placeholder:text-stone-400" />\n              <input type="email" value={customerEmail} onChange={e => setCustomerEmail(e.target.value)} placeholder="Receipt Email (optional)" className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-bold text-stone-900 placeholder:text-stone-400" />\n            </div>',
  ''
);

fs.writeFileSync('src/MarketsRegisterManager.tsx', code);
console.log("Patched POS customer directory");
