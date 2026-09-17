const fs = require('fs');
let txt = fs.readFileSync('src/CommissionBuilderModal.tsx', 'utf8');

const regex = /<\/div>\s*<div className="text-\[10px\] text-stone-500 mt-1">Apple Pay, Google Pay, Cards<\/div>[\s\S]*?<label className="block text-xs font-bold text-stone-700 uppercase mb-2">Payment Terms<\/label>/;

const fix = `</div>
                    </div>
                    {/* Payment Gateway Toggle Removed - Strict Square POS */}
                    <div className="pt-2 border-t border-stone-200">
                        <label className="block text-xs font-bold text-stone-700 uppercase mb-2">Payment Terms</label>`;

txt = txt.replace(regex, fix);
fs.writeFileSync('src/CommissionBuilderModal.tsx', txt);
