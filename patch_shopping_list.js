import fs from 'fs';

let code = fs.readFileSync('src/components/ShoppingList.tsx', 'utf8');

// 1. Conditionally render ShoppingList - return null if nothing to buy
const renderSearch = `  return (
    <div className="bg-white p-4 sm:p-6 rounded-xl border border-stone-200 shadow-md">
      <div className="flex items-center gap-3 mb-6">`;
const renderReplace = `  if (shoppingData.toBuy.length === 0 && shoppingData.leopardData.packsToBuy === 0) {
    return null;
  }

  return (
    <div className="bg-white p-4 sm:p-6 rounded-xl border border-stone-200 shadow-md">
      <div className="flex items-center gap-3 mb-6">`;
code = code.replace(renderSearch, renderReplace);

// 2. Adjust quick restock buttons
const quickRestockSearch = `                      {/* Quick Restock UI */}
                      <div className="mt-3 inline-flex items-center gap-2 p-1 bg-white border border-stone-200 rounded-lg shadow-2xs">
                        <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider px-1">Quick Restock:</span>
                        <div className="flex items-center">
                          <input 
                            type="number" 
                            min="0"
                            step="any"
                            value={restockVals[item.material.id] ?? item.packsNeeded ?? item.deficit}
                            onChange={(e) => setRestockVals({...restockVals, [item.material.id]: e.target.value})}
                            className="w-14 h-7 text-xs border border-stone-300 rounded-l-md px-1.5 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
                          />
                          <button 
                            onClick={() => handleRestock(item.material, restockVals[item.material.id], item.packsNeeded ?? item.deficit)}
                            className="h-7 px-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-r-md transition-colors flex items-center gap-1 cursor-pointer"
                          >
                            <Plus size={12} /> Add
                          </button>
                        </div>
                      </div>`;
const quickRestockReplace = `                      {/* Quick Restock UI */}
                      <div className="mt-3 inline-flex items-center gap-2 p-1 bg-white border border-stone-200 rounded-lg shadow-2xs">
                        <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider px-1">Quick Restock:</span>
                        <div className="flex items-center gap-1">
                          <button 
                            onClick={() => handleRestock(item.material, '1', 1)}
                            className="h-7 px-2.5 bg-emerald-600/10 hover:bg-emerald-600 hover:text-white text-emerald-700 text-xs font-bold rounded-md transition-colors flex items-center gap-1 cursor-pointer border border-emerald-200"
                            title="Restock 1 Pack/Unit"
                          >
                            +1
                          </button>
                          <button 
                            onClick={() => handleRestock(item.material, '2', 2)}
                            className="h-7 px-2.5 bg-emerald-600/10 hover:bg-emerald-600 hover:text-white text-emerald-700 text-xs font-bold rounded-md transition-colors flex items-center gap-1 cursor-pointer border border-emerald-200"
                            title="Restock 2 Packs/Units"
                          >
                            +2
                          </button>
                          <button 
                            onClick={() => handleRestock(item.material, '4', 4)}
                            className="h-7 px-2.5 bg-emerald-600/10 hover:bg-emerald-600 hover:text-white text-emerald-700 text-xs font-bold rounded-md transition-colors flex items-center gap-1 cursor-pointer border border-emerald-200"
                            title="Restock 4 Packs/Units"
                          >
                            +4
                          </button>
                        </div>
                      </div>`;
code = code.replace(quickRestockSearch, quickRestockReplace);

// 3. Update Leopard logic for 300g clutches
const leopardSearch = `          if (recipeNameLower.includes('chelsea mini') || recipeNameLower.includes('mini')) {
            grams = 200; // 25% of 800g
          } else if (recipeNameLower.includes('clutch') || recipeNameLower.includes('sam')) {
            grams = 400; // All Sam Clutches use 400 grams (two skeins)
          }`;
const leopardReplace = `          if (recipeNameLower.includes('chelsea mini') || recipeNameLower.includes('mini')) {
            grams = 200; // 25% of 800g
          } else if (recipeNameLower.includes('clutch') || recipeNameLower.includes('sam')) {
            grams = 300; // All Clutches use 300 grams
          }`;
code = code.replace(leopardSearch, leopardReplace);

fs.writeFileSync('src/components/ShoppingList.tsx', code);
