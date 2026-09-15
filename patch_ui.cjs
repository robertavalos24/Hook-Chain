const fs = require('fs');

let code = fs.readFileSync('src/StudioSettingsHub.tsx', 'utf8');

const oldSection = `
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="text-sm font-bold text-stone-900">Commission Handle & Strap Styles</h4>
                          <p className="text-xs text-stone-500 mt-0.5">Manage the handle options and surcharges presented to customers in the Commission Customizer.</p>
                        </div>
                      </div>
                        
                      <div className="flex gap-2 items-center">
                        <input 
                          type="text" 
                          value={newHandleName} 
                          onChange={(e) => setNewHandleName(e.target.value)}
                          placeholder="Handle Name (e.g. Braided Rope Strap)"
                          className="flex-1 bg-stone-50 border border-stone-200 rounded-xl px-4 py-2 text-sm font-bold text-stone-700 outline-none focus:border-stone-400"
                        />
                        <div className="relative w-32">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 text-sm font-bold">$</span>
                          <input 
                            type="number" 
                            value={newHandlePrice} 
                            onChange={(e) => setNewHandlePrice(e.target.value)}
                            placeholder="0"
                            min="0"
                            className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-7 pr-3 py-2 text-sm font-bold text-stone-700 outline-none focus:border-stone-400"
                          />
                        </div>
                        <button 
                          type="button"
                          onClick={() => {
                            if (newHandleName.trim()) {
                              setCustomerHandleStyles([
                                ...customerHandleStyles, 
                                { 
                                  id: newHandleName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_"), 
                                  name: newHandleName.trim(), 
                                  priceDelta: Number(newHandlePrice) || 0 
                                }
                              ]);
                              setNewHandleName("");
                              setNewHandlePrice("");
                            }
                          }}
                          className="bg-stone-900 text-white rounded-xl px-4 py-2 text-sm font-bold hover:bg-stone-800 transition-colors shrink-0 cursor-pointer"
                        >
                          Add Strap
                        </button>
                      </div>

                      <div className="space-y-2 mt-4">
                        {customerHandleStyles.map((style, idx) => (
                          <div key={idx} className="flex items-center justify-between p-3 bg-stone-50 border border-stone-200 rounded-xl">
                            <div>
                              <span className="text-sm font-bold text-stone-800">{style.name}</span>
                              <span className="ml-2 text-xs font-semibold px-2 py-0.5 rounded-md bg-stone-200 text-stone-700">
                                {style.priceDelta > 0 ? \`+$$\{style.priceDelta}\` : "Included"}
                              </span>
                            </div>
                            <button 
                              type="button"
                              onClick={() => {
                                setCustomerHandleStyles(customerHandleStyles.filter((_, i) => i !== idx));
                              }}
                              className="text-stone-400 hover:text-rose-500 transition-colors p-1 cursor-pointer"
                              title="Delete handle style"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        ))}
                        {customerHandleStyles.length === 0 && (
                          <p className="text-xs text-stone-500 italic">No custom handle styles configured.</p>
                        )}
                      </div>
                    </div>`;

const newSection = `
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="text-sm font-bold text-stone-900">Commission Handle & Strap Variations</h4>
                          <p className="text-xs text-stone-500 mt-0.5">Manage the handle options and surcharges presented to customers in the Commission Customizer.</p>
                        </div>
                      </div>
                        
                      <div className="flex gap-2 items-center">
                        <input 
                          type="text" 
                          value={newHandleName} 
                          onChange={(e) => setNewHandleName(e.target.value)}
                          placeholder="Handle Name (e.g. Braided Rope Strap)"
                          className="flex-1 bg-stone-50 border border-stone-200 rounded-xl px-4 py-2 text-sm font-bold text-stone-700 outline-none focus:border-stone-400"
                        />
                        <div className="relative w-32">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 text-sm font-bold">$</span>
                          <input 
                            type="number" 
                            value={newHandlePrice} 
                            step="any"
                            onChange={(e) => setNewHandlePrice(e.target.value)}
                            placeholder="0"
                            min="0"
                            className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-7 pr-3 py-2 text-sm font-bold text-stone-700 outline-none focus:border-stone-400"
                          />
                        </div>
                        <button 
                          type="button"
                          onClick={() => {
                            if (newHandleName.trim()) {
                              fetch("/api/variations", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  name: newHandleName.trim(),
                                  surcharge: parseFloat(newHandlePrice) || 0,
                                  isActive: true
                                })
                              })
                              .then(res => res.json())
                              .then(data => {
                                if(data.success && data.data) {
                                  setCustomerHandleStyles([...customerHandleStyles, data.data]);
                                  setNewHandleName("");
                                  setNewHandlePrice("");
                                }
                              })
                              .catch(err => console.error("Error adding variation:", err));
                            }
                          }}
                          className="bg-stone-900 text-white rounded-xl px-4 py-2 text-sm font-bold hover:bg-stone-800 transition-colors shrink-0 cursor-pointer"
                        >
                          Add Strap
                        </button>
                      </div>

                      <div className="space-y-2 mt-4">
                        {customerHandleStyles.map((style, idx) => (
                          <div key={style.id} className="flex items-center justify-between p-3 bg-stone-50 border border-stone-200 rounded-xl">
                            <div className="flex-1 flex items-center gap-4">
                              <div className="flex-1">
                                <span className="text-sm font-bold text-stone-800">{style.name}</span>
                                <span className="ml-2 text-xs font-semibold px-2 py-0.5 rounded-md bg-stone-200 text-stone-700">
                                  {style.surcharge > 0 ? \`+$$\{style.surcharge}\` : "Included"}
                                </span>
                              </div>
                              <label className="flex items-center gap-2 cursor-pointer">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                                  {style.isActive ? 'Active' : 'Hidden'}
                                </span>
                                <div className="relative inline-block w-10 h-6">
                                  <input 
                                    type="checkbox" 
                                    className="peer sr-only" 
                                    checked={style.isActive} 
                                    onChange={(e) => {
                                      const newActive = e.target.checked;
                                      setCustomerHandleStyles(prev => prev.map(s => s.id === style.id ? { ...s, isActive: newActive } : s));
                                      fetch(\`/api/variations/\${style.id}\`, {
                                        method: "PUT",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ isActive: newActive })
                                      }).catch(err => console.error("Update failed", err));
                                    }} 
                                  />
                                  <div className="w-10 h-6 bg-stone-200 rounded-full peer-checked:bg-amber-500 transition-colors"></div>
                                  <div className="absolute top-1 left-1 bg-white w-4 h-4 rounded-full transition-transform peer-checked:translate-x-4"></div>
                                </div>
                              </label>
                            </div>
                            <button 
                              type="button"
                              onClick={() => {
                                setCustomerHandleStyles(customerHandleStyles.filter(s => s.id !== style.id));
                                fetch(\`/api/variations/\${style.id}\`, { method: "DELETE" })
                                  .catch(err => console.error("Delete failed", err));
                              }}
                              className="ml-4 text-stone-400 hover:text-rose-500 transition-colors p-1 cursor-pointer"
                              title="Delete handle style"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        ))}
                        {customerHandleStyles.length === 0 && (
                          <p className="text-xs text-stone-500 italic">No custom handle styles configured. Start adding variations above.</p>
                        )}
                      </div>
                    </div>`;

if (code.includes('Commission Handle & Strap Styles')) {
    code = code.replace(oldSection.trim(), newSection.trim());
    fs.writeFileSync('src/StudioSettingsHub.tsx', code);
    console.log("Patched UI");
} else {
    console.log("Could not find section");
}
