/** @jsx window.HookAndChainReact.createElement */
/** @jsxFrag window.HookAndChainReact.Fragment */
// No imports to prevent bundling React!
const { useState, useMemo, useEffect } = (window as any).HookAndChainReact || (window as any).React;

export function AdminRecipePicker({ value, onChange, recipes = [] }: any) {
  const React = (window as any).HookAndChainReact || (window as any).React;
  
  // Parse recipes to find available options
  const availableBases = useMemo(() => {
    const bases = new Set<string>();
    recipes.forEach((r: any) => {
      if (r.name) {
        if (r.name.toLowerCase().includes("chelsea mini")) bases.add("Chelsea Mini");
        else if (r.name.toLowerCase().includes("chelsea double")) bases.add("Chelsea Double");
        else if (r.name.toLowerCase().includes("chelsea")) bases.add("The Chelsea");
        else if (r.name.toLowerCase().includes("sam clutch")) bases.add("Sam Clutch");
        else bases.add("Other");
      }
    });
    return Array.from(bases).sort();
  }, [recipes]);

  const [selectedBase, setSelectedBase] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  const filteredRecipes = useMemo(() => {
    let filtered = recipes.filter((r: any) => !r.isHidden);
    if (selectedBase) {
      if (selectedBase === "Other") {
        filtered = filtered.filter((r: any) => !r.name?.toLowerCase().includes("chelsea") && !r.name?.toLowerCase().includes("sam clutch"));
      } else {
        filtered = filtered.filter((r: any) => r.name?.toLowerCase().includes(selectedBase.toLowerCase()));
      }
    }
    if (searchTerm) {
      filtered = filtered.filter((r: any) => r.name?.toLowerCase().includes(searchTerm.toLowerCase()));
    }
    return filtered.sort((a: any, b: any) => (a.name || "").localeCompare(b.name || ""));
  }, [recipes, selectedBase, searchTerm]);

  useEffect(() => {
    if (!value) {
      // Keep selected base but maybe clear search
    }
  }, [value]);

  return (
    <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold text-stone-600 uppercase mb-1">1. Filter By Base</label>
          <select 
            value={selectedBase} 
            onChange={(e: any) => { setSelectedBase(e.target.value); onChange({ target: { value: "" } }); }}
            className="w-full bg-white border border-stone-300 rounded-lg shadow-sm px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-amber-500"
          >
            <option value="">All Bags</option>
            {availableBases.map((b: string) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold text-stone-600 uppercase mb-1">2. Search Variations</label>
          <input 
            type="text" 
            placeholder="e.g. Fringe, Sequins..." 
            value={searchTerm}
            onChange={(e: any) => { setSearchTerm(e.target.value); onChange({ target: { value: "" } }); }}
            className="w-full bg-white border border-stone-300 rounded-lg shadow-sm px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
        </div>
      </div>
      
      <div>
        <label className="block text-xs font-bold text-stone-600 uppercase mb-1">3. Select Final Recipe</label>
        {filteredRecipes.length === 0 ? (
          <div className="p-3 bg-rose-50 text-rose-600 text-sm rounded-lg border border-rose-100">
            No recipes match your criteria.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-2 pb-2">
            {filteredRecipes.map((r: any) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onChange({ target: { value: r.id } })}
                className={`text-left p-2.5 rounded-lg border text-xs flex flex-col gap-0.5 transition-all cursor-pointer ${
                  value === r.id 
                    ? "bg-amber-100 border-amber-400 ring-1 ring-amber-400" 
                    : "bg-white border-stone-200 hover:border-amber-300 hover:bg-amber-50"
                }`}
              >
                <span className="font-bold text-stone-800 line-clamp-1">{r.name}</span>
                <span className="text-stone-500 font-medium">${(r.retailPrice || 0).toFixed(2)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Register globally
if (typeof window !== "undefined") {
  (window as any).HookAndChainAdminRecipePicker = AdminRecipePicker;
}
