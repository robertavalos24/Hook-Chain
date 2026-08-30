import fs from 'fs';
let code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

const searchInput = `<input
                      type="text"
                      value={customColorwayName}
                      onChange={e => setCustomColorwayName(e.target.value)}
                      placeholder="e.g. Sequins Gold, Lavender Sparkle, Custom Red"
                      className="flex-1 min-w-[200px] text-xs border border-stone-300 rounded-lg px-3 py-1.5 bg-white"
                    />`;
                    
const replaceInput = `<input
                      type="text"
                      value={customColorwayName}
                      onChange={e => setCustomColorwayName(e.target.value)}
                      placeholder="e.g. Sequins Gold, Lavender Sparkle, Custom Red"
                      list="yarn-colorways-list"
                      className="flex-1 min-w-[200px] text-xs border border-stone-300 rounded-lg px-3 py-1.5 bg-white"
                    />
                    <datalist id="yarn-colorways-list">
                      {yarnMaterials.map(y => (
                        <option key={y.id} value={y.name} />
                      ))}
                    </datalist>`;
                    
code = code.replace(searchInput, replaceInput);

fs.writeFileSync('src/components/Recipes.tsx', code);
