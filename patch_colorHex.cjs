const fs = require('fs');

// 1. types.ts
let types = fs.readFileSync('src/types.ts', 'utf-8');
if (!types.includes('colorHex?: string;')) {
  types = types.replace('imageUrl?: string;', 'imageUrl?: string;\n  colorHex?: string;');
  fs.writeFileSync('src/types.ts', types);
}

// 2. Materials.tsx
let materials = fs.readFileSync('src/components/Materials.tsx', 'utf-8');

if (!materials.includes('const [colorHex, setColorHex]')) {
  materials = materials.replace('const [imageUrl, setImageUrl] = useState(\'\');', 'const [imageUrl, setImageUrl] = useState(\'\');\n  const [colorHex, setColorHex] = useState(\'\');');
  
  // Update handleEdit
  materials = materials.replace('setImageUrl(material.imageUrl || \'\');', 'setImageUrl(material.imageUrl || \'\');\n    setColorHex(material.colorHex || \'\');');
  
  // Update openAddModal
  materials = materials.replace('setImageUrl(\'\');', 'setImageUrl(\'\');\n    setColorHex(\'\');');
  
  // Update form submit
  materials = materials.replace('imageUrl: imageUrl.trim() || undefined,', 'imageUrl: imageUrl.trim() || undefined,\n      colorHex: (finalCategory === \'Yarn\' || unit === \'skeins\') && colorHex.trim() ? colorHex.trim() : undefined,');

  // Add field in form
  const colorField = `
                {/* Custom Hex Color for Yarn */}
                {(category === 'Yarn' || unit === 'skeins') && (
                  <div>
                    <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                      <span>Custom Color Hex</span>
                      {colorHex && (
                        <div className="flex items-center gap-2">
                           <div className="w-4 h-4 rounded-full border border-stone-200" style={{ backgroundColor: colorHex }} />
                           <button type="button" onClick={() => setColorHex('')} className="text-[10px] text-stone-400 hover:text-stone-700">Clear</button>
                        </div>
                      )}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={colorHex || '#ffffff'}
                        onChange={e => setColorHex(e.target.value)}
                        className="w-10 h-10 p-1 bg-white border border-stone-200 rounded-lg cursor-pointer"
                      />
                      <input
                        type="text"
                        value={colorHex}
                        onChange={e => setColorHex(e.target.value)}
                        placeholder="e.g. #FF5733"
                        className="flex-1 bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500"
                      />
                    </div>
                    <span className="text-[10px] text-stone-400 mt-1 block">Overrides the default color tint in the swatch preview.</span>
                  </div>
                )}
`;
  materials = materials.replace('{/* Image Upload */}', colorField + '\n              {/* Image Upload */}');

  fs.writeFileSync('src/components/Materials.tsx', materials);
}

