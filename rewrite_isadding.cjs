const fs = require('fs');
let code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

const isAddingStart = code.indexOf('{isAdding && (');
const catalogStart = code.indexOf('{/* Recipes Catalog Grid */}');

if (isAddingStart === -1 || catalogStart === -1) {
  console.log("Could not find boundaries");
  process.exit(1);
}

const beforeIsAdding = code.substring(0, isAddingStart);
const afterCatalog = code.substring(catalogStart);

const newIsAdding = `{isAdding && (
        <div 
          className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          onClick={() => { if (!isLocked) setIsAdding(false); setEditingId(null); }}
        >
          <div 
            className="bg-white w-full max-w-2xl rounded-xl shadow-md border border-stone-200 my-auto max-h-[85vh] flex flex-col overflow-hidden animate-fadeIn"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-5 sm:p-6 border-b border-stone-200 flex items-center justify-between bg-stone-50/70">
              <div>
                <h3 className="text-xl font-serif text-stone-900 font-bold">
                  {editingId ? '✏️ Edit Bag Recipe' : '✨ Create Bag Blueprint'}
                </h3>
              </div>
              <button
                type="button"
                onClick={resetForm}
                className="p-2 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
                title="Close"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 sm:p-6 overflow-y-auto flex-1">
              <form id="recipe-modal-form" onSubmit={handleSubmit}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
                  <div>
                    <label className="block text-sm font-medium text-stone-700 mb-1">Recipe Name</label>
                    <input 
                      type="text" 
                      value={name} 
                      onChange={e => setName(e.target.value)} 
                      required 
                      className="w-full border-stone-300 rounded-md shadow-sm focus:border-stone-500 focus:ring-stone-500 px-3 py-2 border text-sm" 
                       placeholder="e.g. Sam Clutch (Mooaske)" 
                       disabled={isLocked}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-stone-700 mb-1">Base Target Retail Price ($)</label>
                    <div className="relative">
                      <span className="absolute left-3 top-2 text-stone-400 text-sm">$</span>
                      <input 
                         type="number" 
                         step="0.01" 
                         min="0"
                        value={retailPrice} 
                         onChange={e => setRetailPrice(e.target.value)} 
                         required 
                         className="w-full pl-7 pr-3 py-2 border-stone-300 rounded-md shadow-sm focus:border-stone-500 focus:ring-stone-500 border text-sm font-semibold text-stone-900" 
                         placeholder="65.00" 
                         disabled={isLocked}
                      />
                    </div>
                  </div>
                </div>

                {/* Material Requirements */}
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-semibold text-stone-700">
                      Required Materials
                    </label>
                  </div>
                  <div className="space-y-3">
                    {recipeMaterials.map((rm, idx) => {
                      const selectedMat = materials.find(m => m.id === rm.materialId);
                      const isYarn = selectedMat ? (selectedMat.category === 'Yarn' || selectedMat.unit === 'skeins') : true;
                      
                      return (
                        <div key={idx} className="flex flex-col sm:flex-row gap-3 p-3 bg-stone-50 rounded-lg border border-stone-200/70 items-start sm:items-center">
                          <div className="w-full sm:w-48">
                            <input
                              type="text"
                              value={rm.roleName}
                              onChange={e => {
                                const newRms = [...recipeMaterials];
                                newRms[idx].roleName = e.target.value;
                                setRecipeMaterials(newRms);
                              }}
                              placeholder={isYarn ? "e.g. Main Yarn" : "e.g. Closure Clasp"}
                              className="w-full text-xs font-medium border-stone-300 rounded-md shadow-sm border px-2.5 py-2 bg-white"
                            />
                          </div>
                          
                          <div className="flex-1 w-full">
                            <select
                              value={rm.materialId}
                              onChange={e => {
                                const newRms = [...recipeMaterials];
                                newRms[idx].materialId = e.target.value;
                                const mat = materials.find(m => m.id === e.target.value);
                                if (mat && !newRms[idx].roleName) {
                                  newRms[idx].roleName = (mat.category === 'Yarn' || mat.unit === 'skeins') ? 'Main Yarn' : mat.name;
                                }
                                setRecipeMaterials(newRms);
                              }}
                              className="w-full text-sm border-stone-300 rounded-md shadow-sm border px-3 py-2 bg-white"
                              required
                              disabled={isLocked}
                            >
                              <option value="">Select material...</option>
                              {materials.map(m => (
                                <option key={m.id} value={m.id}>
                                  [{m.category}] {m.name} (\${((typeof m.unitCost === 'number' ? m.unitCost : parseFloat(String(m.unitCost)) || 0)).toFixed(2)}/{m.unit})
                                </option>
                              ))}
                            </select>
                          </div>
                          
                          <div className="flex items-center gap-1.5 w-full sm:w-auto">
                            <input 
                               type="number" 
                               min="0.01"
                              step="0.01"
                              value={rm.quantity}
                              onChange={e => {
                                const newRms = [...recipeMaterials];
                                newRms[idx].quantity = e.target.value;
                                setRecipeMaterials(newRms);
                              }}
                              className="w-24 text-sm font-semibold border-stone-300 rounded-md shadow-sm px-2.5 py-2 border bg-white"
                              placeholder="Amount"
                              required
                              disabled={isLocked}
                            />
                            <span className="text-xs text-stone-500 font-medium min-w-[45px]">
                              {selectedMat?.unit || 'units'}
                            </span>
                          </div>
                          
                          <button 
                             type="button" 
                             onClick={() => {
                              if (recipeMaterials.length > 1) {
                                setRecipeMaterials(recipeMaterials.filter((_, i) => i !== idx));
                              } else {
                                setRecipeMaterials([{ materialId: '', quantity: '1.0', roleName: 'Main Yarn' }]);
                              }
                            }}
                            className="p-2 text-stone-400 hover:text-stone-700 transition-colors self-end sm:self-auto cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Remove component slot"
                            disabled={isLocked}
                          >
                            <X size={16} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  
                  <div className="flex gap-3 mt-3">
                    <button 
                       type="button" 
                       onClick={() => {
                        const used = new Set(recipeMaterials.map(r => r.materialId));
                        const nextYarn = materials.find(m => (m.category === 'Yarn' || m.unit === 'skeins') && !used.has(m.id)) || materials[0];
                        setRecipeMaterials([
                          ...recipeMaterials, 
                           { materialId: nextYarn?.id || '', quantity: '1.0', roleName: 'Accent Yarn' }
                        ]);
                      }}
                      className="inline-flex items-center text-xs font-medium bg-purple-50 text-purple-700 hover:bg-purple-100 px-3 py-1.5 rounded-lg border border-purple-200 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      disabled={isLocked}
                    >
                      <Plus size={14} className="mr-1" /> Add Yarn Skein Slot
                    </button>
                    <button 
                       type="button" 
                       onClick={() => {
                        const used = new Set(recipeMaterials.map(r => r.materialId));
                        const nextHw = materials.find(m => m.category !== 'Yarn' && m.unit !== 'skeins' && !used.has(m.id)) || materials[0];
                        setRecipeMaterials([
                          ...recipeMaterials, 
                           { materialId: nextHw?.id || '', quantity: '1', roleName: nextHw?.name || 'Hardware' }
                        ]);
                      }}
                      className="inline-flex items-center text-xs font-medium bg-stone-100 text-stone-700 hover:bg-stone-200 px-3 py-1.5 rounded-lg border border-stone-200 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      disabled={isLocked}
                    >
                      <Plus size={14} className="mr-1" /> Add Hardware / Accessory
                    </button>
                  </div>
                </div>

                <div className="mb-6">
                  <label className="block text-sm font-medium text-stone-700 mb-1">Notes / Assembly Instructions (Optional)</label>
                  <textarea 
                     value={notes}
                    onChange={e => setNotes(e.target.value)}
                    rows={2}
                    className="w-full border-stone-300 rounded-md shadow-sm focus:border-stone-500 focus:ring-stone-500 px-3 py-2 border text-sm"
                    placeholder="e.g. Uses 6mm crochet hook, finished bag size 8x10 inches"
                    disabled={isLocked}
                  />
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between gap-3 pt-4 border-t border-stone-100">
                  {editingId ? (
                    <button 
                       type="button" 
                       onClick={() => {
                        const r = recipes.find(rec => rec.id === editingId);
                        if (r) {
                          setRecipeToDelete(r);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-red-600 hover:text-red-700 hover:bg-red-50 border border-red-200 transition-colors cursor-pointer"
                    >
                      <Trash2 size={14} />
                      <span>Delete Recipe</span>
                    </button>
                  ) : (
                    <div />
                  )}
                  <div className="flex items-center gap-3">
                    <button 
                       type="button" 
                       onClick={resetForm}
                      className="px-4 py-2 rounded-lg text-sm text-stone-600 hover:bg-stone-100 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button 
                       type="submit" 
                       className="bg-stone-900 text-white px-6 py-2 rounded-lg font-medium text-sm hover:bg-stone-700 transition-colors shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      disabled={isLocked}
                    >
                      {editingId ? (isLocked ? 'Locked' : 'Save Changes') : 'Create Recipe'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      `;

fs.writeFileSync('src/components/Recipes.tsx', beforeIsAdding + newIsAdding + afterCatalog);
