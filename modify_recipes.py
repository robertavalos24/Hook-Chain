import re

with open("src/components/Recipes.tsx", "r") as f:
    content = f.read()

# 1. Add ArrowLeft import
content = content.replace("  BookOpen\n} from 'lucide-react';", "  BookOpen,\n  ArrowLeft\n} from 'lucide-react';")

# 2. Add State hooks
state_hooks = """  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [selectedFamilyView, setSelectedFamilyView] = useState<string | null>(null);
  const [syncToFamily, setSyncToFamily] = useState(false);
"""
content = content.replace("  const [isAdding, setIsAdding] = useState(false);\n  const [editingId, setEditingId] = useState<string | null>(null);", state_hooks)

# 3. Add getFamilyName and replace displayedRecipes and families
old_displayed = """  const displayedRecipes = useMemo(() => {
    let list = recipes;
    if (filterMode === 'active') {
      list = recipes.filter(r => !r.isHidden);
    } else if (filterMode === 'hidden') {
      list = recipes.filter(r => Boolean(r.isHidden));
    }
    
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      list = list.filter(r => 
        (r.name || '').toLowerCase().includes(query) || 
        (r.notes || '').toLowerCase().includes(query)
      );
    }
    
    return list.sort((a, b) => {
      if (!a.isHidden && b.isHidden) return -1;
      if (a.isHidden && !b.isHidden) return 1;
      return (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' });
    });
  }, [recipes, filterMode, searchQuery]);"""

new_displayed = """  const getFamilyName = (recipeName: string) => {
    if (!recipeName) return 'Other';
    const n = recipeName.toLowerCase();
    if (n.includes('chelsea')) return 'Chelsea';
    if (n.includes('sam') || n.includes('clutch')) return 'Sam Clutch';
    return recipeName.split(/(w\\/|with)/i)[0].trim();
  };

  const displayedRecipes = useMemo(() => {
    let list = recipes;
    if (filterMode === 'active') {
      list = recipes.filter(r => !r.isHidden);
    } else if (filterMode === 'hidden') {
      list = recipes.filter(r => Boolean(r.isHidden));
    }
    
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      list = list.filter(r => 
        (r.name || '').toLowerCase().includes(query) || 
        (r.notes || '').toLowerCase().includes(query)
      );
    }
    
    return list.sort((a, b) => {
      if (!a.isHidden && b.isHidden) return -1;
      if (a.isHidden && !b.isHidden) return 1;
      return (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' });
    });
  }, [recipes, filterMode, searchQuery]);

  const families = useMemo(() => {
    const map = new Map<string, import('../types').Recipe[]>();
    displayedRecipes.forEach(r => {
      const base = getFamilyName(r.name);
      if (!map.has(base)) map.set(base, []);
      map.get(base)!.push(r);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [displayedRecipes]);"""

content = content.replace(old_displayed, new_displayed)


# 4. Modify handleSubmit
old_submit_middle = """    const finalImageUrl = cleanImageUrl(imageUrl) || undefined;

    if (editingId) {
      updateRecipe(editingId, {
        name: name.trim(),
        retailPrice: validRetailPrice,
        materials: finalMaterials,
        notes: notes.trim(),
        isHidden,
        isLocked,
        imageUrl: finalImageUrl,
        galleryImages: galleryImages.filter(url => cleanImageUrl(url)).filter(Boolean)
      });
      setSaveSuccessMessage(`Recipe "${name.trim()}" updated successfully! (Price: $${validRetailPrice.toFixed(2)})`);
    } else {
      addRecipe({
        name: name.trim(),
        retailPrice: validRetailPrice,
        materials: finalMaterials,
        notes: notes.trim(),
        isHidden,
        isLocked,
        imageUrl: finalImageUrl,
        galleryImages: galleryImages.filter(url => cleanImageUrl(url)).filter(Boolean)
      });
      setSaveSuccessMessage(`Recipe "${name.trim()}" created successfully! (Price: $${validRetailPrice.toFixed(2)})`);
    }

    setTimeout(() => setSaveSuccessMessage(null), 3500);
    resetForm();
  };"""

new_submit_middle = """    const finalImageUrl = cleanImageUrl(imageUrl) || undefined;
    const finalGalleryImages = galleryImages.map(url => cleanImageUrl(url)).filter(Boolean);
    const finalRecipeData = {
      name: name.trim(),
      retailPrice: validRetailPrice,
      materials: finalMaterials,
      notes: notes.trim(),
      isHidden,
      isLocked,
      imageUrl: finalImageUrl,
      galleryImages: finalGalleryImages
    };

    if (editingId) {
      updateRecipe(editingId, finalRecipeData);
      
      if (syncToFamily) {
        const familyBase = getFamilyName(finalRecipeData.name);
        recipes.forEach(r => {
          if (r.id !== editingId && getFamilyName(r.name) === familyBase) {
            updateRecipe(r.id, { materials: finalMaterials });
          }
        });
      }

      setSaveSuccessMessage(`Recipe "${name.trim()}" updated successfully! (Price: $${validRetailPrice.toFixed(2)})`);
    } else {
      addRecipe(finalRecipeData);
      
      if (syncToFamily) {
        const familyBase = getFamilyName(finalRecipeData.name);
        recipes.forEach(r => {
          if (getFamilyName(r.name) === familyBase) {
            updateRecipe(r.id, { materials: finalMaterials });
          }
        });
      }

      setSaveSuccessMessage(`Recipe "${name.trim()}" created successfully! (Price: $${validRetailPrice.toFixed(2)})`);
    }

    setTimeout(() => setSaveSuccessMessage(null), 3500);
    resetForm();
  };"""

content = content.replace(old_submit_middle, new_submit_middle)

# 5. Insert Sync Checkbox
cancel_btn = """                    <button 
                      type="button" 
                      onClick={() => {
                        resetForm();
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="px-4 py-2 rounded-lg text-xs font-medium text-stone-600 hover:bg-stone-100 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>"""

sync_checkbox = """                  {/* Checkbox for syncing to family */}
                  <div className="p-4 bg-purple-50/50 border border-purple-100 rounded-xl mb-4">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input 
                        type="checkbox"
                        checked={syncToFamily}
                        onChange={e => setSyncToFamily(e.target.checked)}
                        className="mt-1 w-4 h-4 text-purple-600 rounded border-stone-300 focus:ring-purple-500 cursor-pointer"
                      />
                      <div>
                        <span className="block text-sm font-bold text-stone-900">Sync core materials to all "{getFamilyName(name)}" variations</span>
                        <span className="block text-xs text-stone-500 mt-1 leading-relaxed">
                          When saving, overwrite the materials for all other bags in the {getFamilyName(name)} family with the materials defined above. You can then individually edit each variation to add their unique add-ons.
                        </span>
                      </div>
                    </label>
                  </div>

"""
content = content.replace(cancel_btn, sync_checkbox + cancel_btn)

# 6. Replace Grid View
grid_view_old = """      {/* Recipes Catalog Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 sm:gap-6">
        {displayedRecipes.map(recipe => {"""

grid_view_new = """      {/* Recipes Catalog Grid */}
      {!selectedFamilyView ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {families.map(([familyName, familyRecipes]) => (
            <button 
              key={familyName}
              onClick={() => setSelectedFamilyView(familyName)}
              className="bg-white border border-stone-200 rounded-2xl p-6 flex flex-col items-center justify-center text-center hover:border-stone-400 hover:shadow-md transition-all group cursor-pointer"
            >
              <div className="w-16 h-16 rounded-full bg-stone-50 border border-stone-100 flex items-center justify-center text-stone-400 mb-4 group-hover:scale-110 group-hover:bg-purple-50 group-hover:text-purple-600 group-hover:border-purple-200 transition-all">
                <BookOpen size={28} />
              </div>
              <h4 className="text-xl font-bold text-stone-900 mb-1">{familyName}</h4>
              <p className="text-stone-500 text-sm font-medium">
                {familyRecipes.length} variation{familyRecipes.length !== 1 ? 's' : ''}
              </p>
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-stone-200 pb-4">
            <div className="flex items-center gap-3">
              <button 
                onClick={() => setSelectedFamilyView(null)}
                className="p-2 -ml-2 hover:bg-stone-100 rounded-xl text-stone-600 transition-colors cursor-pointer"
              >
                <ArrowLeft size={20} />
              </button>
              <h3 className="text-xl font-bold text-stone-900">{selectedFamilyView} Variations</h3>
            </div>
            <span className="bg-stone-100 text-stone-600 px-3 py-1 rounded-full text-xs font-bold">
              {displayedRecipes.filter(r => getFamilyName(r.name) === selectedFamilyView).length} Recipes
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 sm:gap-6">
            {displayedRecipes.filter(r => getFamilyName(r.name) === selectedFamilyView).map(recipe => {"""

content = content.replace(grid_view_old, grid_view_new)

# Close the selectedFamilyView conditional
closing_old = """                  })()}
                </div>
              </div>
            </div>
          );
        })}
      </div>
"""

closing_new = """                  })()}
                </div>
              </div>
            </div>
          );
        })}
          </div>
        </div>
      )}
"""
content = content.replace(closing_old, closing_new)


with open("src/components/Recipes.tsx", "w") as f:
    f.write(content)

print("Done")
