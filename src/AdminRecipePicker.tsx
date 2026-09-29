import React, { useState, useMemo, useEffect, useRef } from 'react';

// Specific obsolete test/duplicate IDs identified from database analysis
const OBSOLETE_RECIPE_IDS = new Set([
  "r1787629292060", // The Sam Clutch $5 placeholder
  "r1789714210701", // Malformed untitled recipe
  "r1787630717232", // Sam Clutch - No Handle $5 test
  "r1787635681631", // Sam Clutch w/Nicole Sequins $5 test
  "r1787650184274", // Sam Clutch w/ Courtney Fringe $5 test
  "r1787729257298", // Sam Clutch w/Sequins No Handle $5 test
  "r1787921575043", // Sam Clutch With Handle Sequin Fringe $5 test
  "r1787923810184", // Sam Clutch No Handle Fringe $5 test
  "r1787924002319", // Sam Clutch No Handle Fringe Sequins $5 test
  "rec-sam-clutch-master", // Duplicate copy of The Sam Clutch (r1789075804432 is the complete canonical recipe)
  "r1789684504125", // Duplicate Top Handle
  "r1789684525775", // Duplicate Top Handle
  "r1789684535917", // Duplicate Top Handle
  "r1789684561864", // Duplicate Top Handle
  "r1789685110242", // Duplicate Top Handle
  "r1787629183219", // Chelsea - Test
  "r1787629226507", // Chelsea Mini - Test
  "r1787632058688", // Nicole - Sequins OLD
]);

export function AdminRecipePicker({ value, onChange, recipes = [] }: any) {
  const cleanedCacheRef = useRef(false);

  // Clean local storage cache and purge obsolete recipes from Firestore when admin is authenticated
  useEffect(() => {
    try {
      const cached = localStorage.getItem("hc_recipes");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter((r: any) => {
            if (!r || !r.id || !r.name) return false;
            if (OBSOLETE_RECIPE_IDS.has(r.id)) return false;
            const n = String(r.name).toLowerCase().trim();
            if (n.includes("- test") || n.includes("old") || n.includes("test item")) return false;
            if (r.retailPrice !== undefined && r.retailPrice !== null && r.retailPrice <= 5) return false;
            return true;
          });
          if (filtered.length !== parsed.length) {
            localStorage.setItem("hc_recipes", JSON.stringify(filtered));
          }
        }
      }
    } catch (e) {
      console.warn("Recipe cache sanitize error:", e);
    }

    // Trigger cloud purge if admin is authenticated
    try {
      const isAdmin = localStorage.getItem("hc_admin_authenticated") === "true";
      const appContext = (window as any).__appContext;
      if (isAdmin && appContext && typeof appContext.deleteRecipe === "function" && Array.isArray(recipes)) {
        recipes.forEach((r: any) => {
          if (r && r.id && OBSOLETE_RECIPE_IDS.has(r.id)) {
            console.log("Auto-purging obsolete recipe record:", r.id, r.name);
            appContext.deleteRecipe(r.id);
          }
        });
      }
    } catch (err) {
      console.warn("Auto-clean obsolete recipe error:", err);
    }
  }, [recipes]);

  // 1. Sanitize & Deduplicate Recipes:
  // - Purges test stubs and $5 placeholder records
  // - Deduplicates identical models (e.g. keeping canonical $80.00 The Sam Clutch and single Top Handle)
  const canonicalRecipes = useMemo(() => {
    if (!Array.isArray(recipes)) return [];

    // Filter out obsolete/hidden/test records
    const valid = recipes.filter((r: any) => {
      if (!r || !r.name) return false;
      if (r.isHidden) return false;
      if (OBSOLETE_RECIPE_IDS.has(r.id)) return false;

      const nameLower = String(r.name).toLowerCase().trim();
      // Drop any leftover test items or $5 test stubs
      if (nameLower.includes("- test") || nameLower.includes("old") || nameLower.includes("test item")) return false;
      if (r.retailPrice !== undefined && r.retailPrice !== null && Number(r.retailPrice) <= 5) return false;
      return true;
    });

    // Deduplicate by normalized model name
    const deduplicatedMap = new Map<string, any>();
    for (const r of valid) {
      // Normalize name (e.g. "The Sam Clutch" vs "The Sam Clutch ")
      const normName = String(r.name).trim().toLowerCase().replace(/\s+/g, " ");

      if (!deduplicatedMap.has(normName)) {
        deduplicatedMap.set(normName, r);
      } else {
        const existing = deduplicatedMap.get(normName);
        const existingPrice = Number(existing.retailPrice) || 0;
        const currentPrice = Number(r.retailPrice) || 0;
        const existingMats = Array.isArray(existing.materials) ? existing.materials.length : 0;
        const currentMats = Array.isArray(r.materials) ? r.materials.length : 0;

        // Choose the record with canonical price or richer material definition
        if (currentPrice > existingPrice || (currentPrice === existingPrice && currentMats > existingMats)) {
          deduplicatedMap.set(normName, r);
        }
      }
    }

    return Array.from(deduplicatedMap.values()).sort((a: any, b: any) =>
      String(a.name || "").localeCompare(String(b.name || ""), void 0, { sensitivity: "base" })
    );
  }, [recipes]);

  // If the current value is pointing to a duplicate/obsolete recipe ID that was removed,
  // remap it to the matching canonical recipe ID
  useEffect(() => {
    if (!value || canonicalRecipes.length === 0) return;
    const exists = canonicalRecipes.some((r: any) => r.id === value);
    if (!exists) {
      // Find matching recipe by name from original array
      const rawMatch = recipes.find((r: any) => r.id === value);
      if (rawMatch && rawMatch.name) {
        const normName = String(rawMatch.name).trim().toLowerCase().replace(/\s+/g, " ");
        const canonical = canonicalRecipes.find((r: any) =>
          String(r.name).trim().toLowerCase().replace(/\s+/g, " ") === normName
        );
        if (canonical && canonical.id !== value) {
          onChange({ target: { value: canonical.id } });
        }
      }
    }
  }, [value, canonicalRecipes, recipes, onChange]);

  // Determine organized Atelier bases
  const availableBases = useMemo(() => {
    const bases = new Set<string>();
    canonicalRecipes.forEach((r: any) => {
      const name = String(r.name || "").trim();
      const nameLower = name.toLowerCase();
      const hasMiniVar = Array.isArray(r.yarnVariants) && r.yarnVariants.some((v: any) => String(v.name).toLowerCase().includes("mini"));
      const hasDoubleVar = Array.isArray(r.yarnVariants) && r.yarnVariants.some((v: any) => String(v.name).toLowerCase().includes("double"));

      if (nameLower.includes("chelsea mini") || (nameLower.includes("chelsea") && hasMiniVar)) bases.add("Chelsea Mini");
      if (nameLower.includes("chelsea double") || (nameLower.includes("chelsea") && hasDoubleVar)) bases.add("Chelsea Double");
      if (nameLower.includes("chelsea") || nameLower.includes("purse")) bases.add("The Chelsea");
      else if (nameLower.includes("sam clutch") || nameLower.includes("clutch")) bases.add("Sam Clutch");
      else if (nameLower.includes("handle") || nameLower.includes("strap") || nameLower.includes("chain") || r.category === "Handle" || r.category === "Strap") bases.add("Straps & Accessories");
      else if (name) bases.add(name);
    });

    const ordered = ["Sam Clutch", "The Chelsea", "Chelsea Mini", "Chelsea Double", "Straps & Accessories"];
    const otherBases = Array.from(bases).filter(b => !ordered.includes(b));
    return [...ordered.filter(b => bases.has(b)), ...otherBases];
  }, [canonicalRecipes]);

  const [selectedBase, setSelectedBase] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  const filteredRecipes = useMemo(() => {
    let filtered = canonicalRecipes;

    if (selectedBase) {
      if (selectedBase === "Sam Clutch") {
        filtered = filtered.filter((r: any) => String(r.name).toLowerCase().includes("clutch"));
      } else if (selectedBase === "The Chelsea") {
        filtered = filtered.filter((r: any) => {
          const n = String(r.name).toLowerCase();
          return n.includes("chelsea") || n.includes("purse");
        });
      } else if (selectedBase === "Chelsea Mini") {
        filtered = filtered.filter((r: any) => {
          const n = String(r.name).toLowerCase();
          const hasMiniVar = Array.isArray(r.yarnVariants) && r.yarnVariants.some((v: any) => String(v.name).toLowerCase().includes("mini"));
          return n.includes("chelsea mini") || (n.includes("chelsea") && hasMiniVar);
        });
      } else if (selectedBase === "Chelsea Double") {
        filtered = filtered.filter((r: any) => {
          const n = String(r.name).toLowerCase();
          const hasDoubleVar = Array.isArray(r.yarnVariants) && r.yarnVariants.some((v: any) => String(v.name).toLowerCase().includes("double"));
          return n.includes("chelsea double") || (n.includes("chelsea") && hasDoubleVar);
        });
      } else if (selectedBase === "Straps & Accessories") {
        filtered = filtered.filter((r: any) => {
          const n = String(r.name).toLowerCase();
          return n.includes("handle") || n.includes("strap") || n.includes("chain") || r.category === "Handle" || r.category === "Strap";
        });
      } else {
        filtered = filtered.filter((r: any) => String(r.name).toLowerCase() === selectedBase.toLowerCase());
      }
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase().trim();
      filtered = filtered.filter((r: any) => String(r.name).toLowerCase().includes(term));
    }

    return filtered;
  }, [canonicalRecipes, selectedBase, searchTerm]);

  return (
    <div className="bg-stone-50/90 border border-stone-200/90 rounded-xl p-3.5 sm:p-4 space-y-3.5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider mb-1">
            1. Filter By Base
          </label>
          <select
            value={selectedBase}
            onChange={(e: any) => {
              setSelectedBase(e.target.value);
            }}
            className="w-full bg-white border border-stone-300 rounded-lg shadow-2xs px-3 py-2 text-xs sm:text-sm font-medium text-stone-800 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 transition-colors cursor-pointer"
          >
            <option value="">All Bags & Accessories ({canonicalRecipes.length})</option>
            {availableBases.map((b: string) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider mb-1">
            2. Search Models
          </label>
          <input
            type="text"
            placeholder="Search by name, e.g. Clutch, Ella..."
            value={searchTerm}
            onChange={(e: any) => {
              setSearchTerm(e.target.value);
            }}
            className="w-full bg-white border border-stone-300 rounded-lg shadow-2xs px-3 py-2 text-xs sm:text-sm text-stone-800 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 transition-colors"
          />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider">
            3. Select Item Model
          </label>
          <span className="text-[11px] text-stone-500 font-medium">
            {filteredRecipes.length} available
          </span>
        </div>

        {filteredRecipes.length === 0 ? (
          <div className="p-3 bg-amber-50/80 text-amber-800 text-xs rounded-lg border border-amber-200/70 text-center">
            No item models match your filter. Select &ldquo;All Bags &amp; Accessories&rdquo; to view all.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1 pb-1">
            {filteredRecipes.map((r: any) => {
              const isSelected = value === r.id;
              const price = Number(r.retailPrice) || 0;

              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onChange({ target: { value: r.id } })}
                  className={`text-left p-2.5 rounded-xl border text-xs flex flex-col gap-1 transition-all cursor-pointer select-none ${
                    isSelected
                      ? "bg-amber-100/80 border-amber-500 ring-2 ring-amber-500/30 shadow-2xs text-stone-900"
                      : "bg-white border-stone-200/90 hover:border-amber-400 hover:bg-amber-50/40 text-stone-700 shadow-2xs"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 w-full">
                    <span className="font-bold text-stone-900 line-clamp-1 text-xs sm:text-[13px]">
                      {r.name}
                    </span>
                    {isSelected && (
                      <span className="shrink-0 w-2 h-2 rounded-full bg-amber-600" />
                    )}
                  </div>
                  <div className="flex items-center justify-between w-full text-[11px] text-stone-500 font-medium">
                    <span className="font-mono text-stone-700 font-semibold">
                      ${price.toFixed(2)}
                    </span>
                    {r.materials && r.materials.length > 0 && (
                      <span className="text-[10px] text-stone-400">
                        {r.materials.length} {r.materials.length === 1 ? "spec" : "specs"}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// Register globally for dynamic studio loader
if (typeof window !== "undefined") {
  (window as any).HookAndChainAdminRecipePicker = AdminRecipePicker;
}

