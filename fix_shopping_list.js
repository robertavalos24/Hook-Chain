import fs from 'fs';
let code = fs.readFileSync('src/components/ShoppingList.tsx', 'utf8');

// 1. Add Plus, Search, ExternalLink to imports
const searchImports = `import { ClipboardList, AlertCircle, ShoppingCart, CheckCircle2, Copy } from 'lucide-react';`;
const replaceImports = `import { ClipboardList, AlertCircle, ShoppingCart, CheckCircle2, Copy, ExternalLink, Plus } from 'lucide-react';`;
code = code.replace(searchImports, replaceImports);

// 2. Add updateMaterial to Props
const searchProps = `interface ShoppingListProps {
  orders: Order[];
  materials: Material[];
  recipes: Recipe[];
}`;
const replaceProps = `interface ShoppingListProps {
  orders: Order[];
  materials: Material[];
  recipes: Recipe[];
  updateMaterial: (id: string, updates: Partial<Material>) => void;
}`;
code = code.replace(searchProps, replaceProps);

// 3. Add updateMaterial to component signature and add state/handlers
const searchSig = `export function ShoppingList({ orders, materials, recipes }: ShoppingListProps) {
  const [copied, setCopied] = useState(false);`;
const replaceSig = `export function ShoppingList({ orders, materials, recipes, updateMaterial }: ShoppingListProps) {
  const [copied, setCopied] = useState(false);
  const [restockVals, setRestockVals] = useState<Record<string, string>>({});

  const handleRestock = (material: Material, amountStr: string | undefined, defaultAmount: number) => {
    const amount = amountStr !== undefined ? parseFloat(amountStr) : defaultAmount;
    if (isNaN(amount) || amount <= 0) return;
    
    updateMaterial(material.id, { stock: (material.stock || 0) + amount });
    
    // Clear local state for this item
    setRestockVals(prev => {
      const next = { ...prev };
      delete next[material.id];
      return next;
    });
  };`;
code = code.replace(searchSig, replaceSig);

// 4. Update the item rendering to include Amazon links and Quick Restock
const searchItemRender = `                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-stone-800">{item.material.name}</h4>
                        {item.material.link && (
                          <a 
                            href={item.material.link} 
                            target="_blank" 
                            rel="noreferrer"
                            className="text-[10px] bg-stone-100 text-stone-500 px-2 py-0.5 rounded-full hover:bg-stone-200"
                          >
                            Buy Link ↗
                          </a>
                        )}
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-xs text-stone-500">
                        <span>Required: <strong className="text-stone-700">{item.needed}</strong> {item.material.unit}</span>
                        <span className="w-1 h-1 rounded-full bg-stone-300" />
                        <span>In Stock: <strong className="text-stone-700">{item.stock}</strong> {item.material.unit}</span>
                      </div>
                    </div>
                    
                    <div className="text-right">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-rose-100 text-rose-800 rounded-lg font-bold text-sm">
                        <AlertCircle size={14} />
                        Buy {item.deficit}
                      </div>
                      <div className="text-[10px] text-stone-400 font-medium mt-1 uppercase tracking-wider">
                        ~$\${item.costEstimate.toFixed(2)} Est.
                      </div>
                    </div>`;
                    
const replaceItemRender = `                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-stone-800">{item.material.name}</h4>
                        <a 
                          href={item.material.link || \`https://www.amazon.com/s?k=\${encodeURIComponent(item.material.name)}\`} 
                          target="_blank" 
                          rel="noreferrer"
                          className="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full hover:bg-amber-200 flex items-center gap-1 font-semibold transition-colors"
                        >
                          <ExternalLink size={10} />
                          {item.material.link ? 'Buy Link' : 'Search Amazon'}
                        </a>
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-xs text-stone-500">
                        <span>Required: <strong className="text-stone-700">{item.needed}</strong> {item.material.unit}</span>
                        <span className="w-1 h-1 rounded-full bg-stone-300" />
                        <span>In Stock: <strong className="text-stone-700">{item.stock}</strong> {item.material.unit}</span>
                        <span className="w-1 h-1 rounded-full bg-stone-300" />
                        <span className="text-rose-600 font-bold flex items-center gap-1"><AlertCircle size={12}/> Deficit: {item.deficit}</span>
                      </div>
                      
                      {/* Quick Restock UI */}
                      <div className="mt-3 inline-flex items-center gap-2 p-1.5 bg-white border border-stone-200 rounded-lg shadow-2xs">
                        <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider px-1">Quick Restock:</span>
                        <div className="flex items-center">
                          <input 
                            type="number" 
                            min="0"
                            step="any"
                            value={restockVals[item.material.id] ?? item.deficit}
                            onChange={(e) => setRestockVals({...restockVals, [item.material.id]: e.target.value})}
                            className="w-16 h-7 text-xs border border-stone-300 rounded-l-md px-2 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
                          />
                          <button 
                            onClick={() => handleRestock(item.material, restockVals[item.material.id], item.deficit)}
                            className="h-7 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-r-md transition-colors flex items-center gap-1 cursor-pointer"
                          >
                            <Plus size={12} /> Add
                          </button>
                        </div>
                      </div>
                    </div>
                    
                    <div className="text-right flex-shrink-0 ml-4">
                      <div className="text-xs text-stone-500 font-medium">Est. Cost</div>
                      <div className="text-lg font-bold text-stone-800">
                        $\${item.costEstimate.toFixed(2)}
                      </div>
                    </div>`;
                    
code = code.replace(searchItemRender, replaceItemRender);

fs.writeFileSync('src/components/ShoppingList.tsx', code);
