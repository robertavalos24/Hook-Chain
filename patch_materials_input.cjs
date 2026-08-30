const fs = require('fs');
let content = fs.readFileSync('src/components/Materials.tsx', 'utf8');

// Insert color picker
content = content.replace(
  '{/* Image Upload for Yarn/Hardware */}',
  `{/* Yarn Color Swatch */}
              {(category === 'Yarn' || unit === 'skeins') && (
                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                    <span>Yarn Color Swatch</span>
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={colorHex || '#d6d3d1'}
                      onChange={(e) => setColorHex(e.target.value)}
                      className="w-10 h-10 rounded-lg cursor-pointer border-0 p-0"
                    />
                    <input
                      type="text"
                      placeholder="#HEXCODE"
                      value={colorHex}
                      onChange={(e) => setColorHex(e.target.value)}
                      className="flex-1 bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500"
                    />
                    {colorHex && (
                      <button
                        type="button"
                        onClick={() => setColorHex('')}
                        className="text-[10px] bg-stone-200 hover:bg-stone-300 text-stone-700 px-2 py-1 rounded-md font-bold transition-colors cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <span className="text-[10px] text-stone-400 mt-1 block">Optional: Visual swatch color for this yarn. Overrides Amazon photo.</span>
                </div>
              )}

              {/* Image Upload for Yarn/Hardware */}`
);

fs.writeFileSync('src/components/Materials.tsx', content);
