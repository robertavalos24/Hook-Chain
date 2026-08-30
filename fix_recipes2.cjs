const fs = require('fs');
let content = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

const target = `<div className="mb-5">
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Notes / Instructions (Optional)</label>`;

const replacement = `<div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Total Yarn Yardage (Optional)</label>
                    <input 
                      type="number"
                      step="any"
                      min="0"
                      value={yarnLengthYards}
                      onChange={e => setYarnLengthYards(e.target.value)}
                      className="w-full border-stone-300 rounded-lg shadow-2xs focus:border-stone-500 focus:ring-stone-500 px-3 py-2 border text-xs"
                      placeholder="e.g. 150"
                      disabled={isLocked}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Notes / Instructions (Optional)</label>`;

content = content.replace(target, replacement);

content = content.replace(
  'placeholder="e.g. Uses 6mm crochet hook, finished bag size 8x10 inches"\n                    disabled={isLocked}\n                  />\n                </div>',
  'placeholder="e.g. Uses 6mm crochet hook, finished bag size 8x10 inches"\n                    disabled={isLocked}\n                  />\n                  </div>\n                </div>'
);

fs.writeFileSync('src/components/Recipes.tsx', content);
