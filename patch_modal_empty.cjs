const fs = require('fs');

let code = fs.readFileSync('src/CommissionBuilderModal.tsx', 'utf8');

const targetStr = `                    <div className="space-y-2.5">
                      {customerHandleStyles.map(s => (`;

const replaceStr = `                    <div className="space-y-2.5">
                      {customerHandleStyles.length === 0 && (
                        <div className="p-4 bg-stone-50 border border-stone-200 rounded-xl text-center">
                          <p className="text-sm font-bold text-stone-700">No handle options available</p>
                          <p className="text-xs text-stone-500 mt-1">Please contact the studio to select a custom strap.</p>
                        </div>
                      )}
                      {customerHandleStyles.map(s => (`;

code = code.replace(targetStr, replaceStr);

fs.writeFileSync('src/CommissionBuilderModal.tsx', code);
console.log("Patched empty state in CommissionBuilderModal");
