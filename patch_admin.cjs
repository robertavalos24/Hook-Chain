const fs = require('fs');
let code = fs.readFileSync('src/StudioSettingsHub.tsx', 'utf8');

// 1. Update the interface
code = code.replace(
  'const [customerHandleStyles, setCustomerHandleStyles] = useState<{id:string, name:string, surcharge:number, isActive:boolean}[]>([]);',
  'const [customerHandleStyles, setCustomerHandleStyles] = useState<{id:string, name:string, surcharge:number, isActive:boolean, imageUrl?:string}[]>([]);'
);

// 2. Add new handle image state
code = code.replace(
  'const [newHandlePrice, setNewHandlePrice] = useState("");',
  'const [newHandlePrice, setNewHandlePrice] = useState("");\n  const [newHandleImage, setNewHandleImage] = useState("");'
);

// 3. Update the Add row UI
const oldAddRow = `                      <div className="flex gap-2 items-center">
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
                      </div>`;

const newAddRow = `                      <div className="flex flex-col gap-2">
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
                                    isActive: true,
                                    imageUrl: newHandleImage.trim() || null
                                  })
                                })
                                .then(res => res.json())
                                .then(data => {
                                  if(data.success && data.data) {
                                    setCustomerHandleStyles([...customerHandleStyles, data.data]);
                                    setNewHandleName("");
                                    setNewHandlePrice("");
                                    setNewHandleImage("");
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
                        <input 
                          type="text" 
                          value={newHandleImage} 
                          onChange={(e) => setNewHandleImage(e.target.value)}
                          placeholder="Image URL (Optional - direct link to photo)"
                          className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-2 text-sm font-bold text-stone-700 outline-none focus:border-stone-400"
                        />
                      </div>`;

code = code.replace(oldAddRow, newAddRow);

// 4. Update the mapping row UI to show thumbnail/link indicator
const oldRow = `<div className="flex-1 flex items-center gap-4">
                              <div className="flex-1">
                                <span className="text-sm font-bold text-stone-800">{style.name}</span>
                                <span className="ml-2 text-xs font-semibold px-2 py-0.5 rounded-md bg-stone-200 text-stone-700">
                                  {style.surcharge > 0 ? \`+$\${style.surcharge}\` : "Included"}
                                </span>
                              </div>`;

const newRow = `<div className="flex-1 flex items-center gap-4">
                              {style.imageUrl ? (
                                <img src={style.imageUrl} alt={style.name} className="w-10 h-10 object-cover rounded-md border border-stone-200" />
                              ) : (
                                <div className="w-10 h-10 rounded-md bg-stone-100 border border-stone-200 flex items-center justify-center">
                                  <span className="text-[10px] text-stone-400">No Img</span>
                                </div>
                              )}
                              <div className="flex-1">
                                <span className="text-sm font-bold text-stone-800">{style.name}</span>
                                <span className="ml-2 text-xs font-semibold px-2 py-0.5 rounded-md bg-stone-200 text-stone-700">
                                  {style.surcharge > 0 ? \`+$\${style.surcharge}\` : "Included"}
                                </span>
                              </div>`;

code = code.replace(oldRow, newRow);

fs.writeFileSync('src/StudioSettingsHub.tsx', code);
console.log("Patched StudioSettingsHub.tsx");
