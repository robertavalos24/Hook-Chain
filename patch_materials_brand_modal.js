import fs from 'fs';
let code = fs.readFileSync('src/components/Materials.tsx', 'utf8');

// State
const stateInsert = `  const [isBrandTierModalOpen, setIsBrandTierModalOpen] = useState(false);`;
const stateNew = `  const [isBrandTierModalOpen, setIsBrandTierModalOpen] = useState(false);
  const [isBrandManagerOpen, setIsBrandManagerOpen] = useState(false);`;
code = code.replace(stateInsert, stateNew);

// Add Manage Brands button in the quick filter area
const buttonInsert = `<div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider whitespace-nowrap mr-0.5">
              Brand:
            </span>`;
const buttonNew = `<div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider whitespace-nowrap mr-0.5">
              Brand:
            </span>
            <button 
              onClick={() => setIsBrandManagerOpen(true)}
              className="px-2 py-1 bg-stone-100 hover:bg-stone-200 text-stone-600 rounded-md text-[10px] font-bold uppercase transition-colors"
              title="Manage Brands"
            >
              Manage
            </button>`;
code = code.replace(buttonInsert, buttonNew);

// Add Modal at the bottom
const modalInsert = `      {/* 7. Batch Brand Premium Tier Manager Modal */}`;
const modalNew = `      {/* Manage Brands Modal */}
      {isBrandManagerOpen && (
        <div className="fixed inset-0 bg-stone-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-stone-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-serif font-bold text-stone-900">Manage Brands</h3>
              <button onClick={() => setIsBrandManagerOpen(false)} className="text-stone-400 hover:text-stone-700">
                <X size={18} />
              </button>
            </div>
            <p className="text-xs text-stone-500 mb-4">
              Delete brands you no longer use to remove them from dropdowns and filters. This will remove the brand association from any current materials.
            </p>
            <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
              {allBrands.length === 0 ? (
                <div className="text-center py-4 text-sm text-stone-400">No active brands found.</div>
              ) : (
                allBrands.map(b => (
                  <div key={b} className="flex items-center justify-between bg-stone-50 border border-stone-200 rounded-lg p-2.5">
                    <span className="text-sm font-semibold text-stone-800">{b}</span>
                    <button 
                      onClick={() => {
                        if (confirm(\`Are you sure you want to delete "\${b}"? It will be removed from all inventory items.\`)) {
                          deleteBrand(b);
                        }
                      }}
                      className="text-red-500 hover:bg-red-50 p-1.5 rounded-md transition-colors"
                      title="Delete Brand"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>
            <div className="mt-5 pt-3 border-t border-stone-100 text-right">
              <button 
                onClick={() => setIsBrandManagerOpen(false)}
                className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs rounded-xl transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Batch Brand Premium Tier Manager Modal */}`;
code = code.replace(modalInsert, modalNew);

fs.writeFileSync('src/components/Materials.tsx', code);
