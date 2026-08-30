const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

const targetStr = `                    <div className="p-6 flex flex-col flex-1">
                      <div className="flex justify-between items-start gap-4 mb-2">
                        <h3 className="font-serif tracking-tight text-lg text-stone-900 leading-tight">{bag.name}</h3>`;

const replacement = `                    <div className="p-6 flex flex-col flex-1">
                      <div className="flex justify-between items-start gap-4 mb-2">
                        <div className="flex flex-col gap-1.5">
                          <h3 className="font-serif tracking-tight text-lg text-stone-900 leading-tight">{bag.name}</h3>
                          {materials.some(m => (m.category === 'Yarn' || m.unit === 'skeins') && cleanCustomerColorName(m.name) === cleanCustomerColorName(resolved.colorName || '') && isPremiumYarn(m)) && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-200/60 bg-amber-50 text-amber-800 text-[10px] font-bold self-start uppercase tracking-wider shadow-xs">
                              <Sparkles size={10} className="text-amber-500" /> Premium Yarn
                            </span>
                          )}
                        </div>`;

if(code.includes(targetStr)) {
  code = code.replace(targetStr, replacement);
  fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
  console.log("Patched ready made bags premium info.");
} else {
  console.log("Could not find target string.");
}
