const fs = require('fs');
let code = fs.readFileSync('src/components/Orders.tsx', 'utf8');

const hookTarget = /const \[isAdding, setIsAdding\] = useState\(false\);\n\s+const \[editingId, setEditingId\] = useState<string \| null>\(null\);/;
const hookReplace = `const [isAdding, setIsAdding] = useState(false);
  const [simpleEditOrder, setSimpleEditOrder] = useState<Order | null>(null);`;
code = code.replace(hookTarget, hookReplace);

const handleEditTarget = /const handleEdit = \(order: Order\) => \{[\s\S]*?setIsAdding\(true\);\n\s+\};/;
const handleEditReplace = `const handleEdit = (order: Order) => {
    setSimpleEditOrder(order);
  };`;
code = code.replace(handleEditTarget, handleEditReplace);

const resetFormTarget = /const resetForm = \(\) => \{[\s\S]*?setEditingId\(null\);\n\s+\};/;
const resetFormReplace = `const resetForm = () => {
    setCustomerName('');
    setCustomerContact('');
    setRecipeId('');
    setYarnColorName('');
    setOrderMaterials([]);
    setNotes('');
    setCustomPrice('');
    setOrderPricingAnalysis(null);
    setIsAdding(false);
  };`;
code = code.replace(resetFormTarget, resetFormReplace);

const formConditionTarget = /\{editingId \? '✏️ Edit Customer Order' : '🛍️ Log a New Bag Order'\}/;
const formConditionReplace = `{'🛍️ Log a New Bag Order'}`;
code = code.replace(formConditionTarget, formConditionReplace);

const formAutoDeductTarget = /\{!editingId && \([\s\S]*?Auto-deducts yarn skeins & materials[\s\S]*?\)\]/;
const formAutoDeductReplace = `<span className="text-xs text-stone-500 bg-stone-100 px-3 py-1 rounded-full">
                Auto-deducts yarn skeins & materials
              </span>`;
code = code.replace(formAutoDeductTarget, formAutoDeductReplace);

const formButtonsTarget = /\{editingId \? \([\s\S]*?<div \/>\n\s+\}\)/;
const formButtonsReplace = `<div />`;
code = code.replace(formButtonsTarget, formButtonsReplace);

const formSaveBtnTarget = /\{editingId \? 'Save Changes' : 'Place Order & Deduct Inventory'\}/;
const formSaveBtnReplace = `{'Place Order & Deduct Inventory'}`;
code = code.replace(formSaveBtnTarget, formSaveBtnReplace);

const submitTarget = /if \(editingId\) \{[\s\S]*?\} else \{/g;
// Actually I don't even need to replace submitTarget, because I can just remove editingId. 
// Wait, handleSubmit still references editingId. Let me just replace the entire handleSubmit editingId block.
const handleSubmitFullTarget = /if \(editingId\) \{[\s\S]*?setSortToastMessage\('✓ Order Updated & Auto-Sorted'\);\n\s+setTimeout\(\(\) => setSortToastMessage\(null\), 2500\);\n\s+\} else \{/
const handleSubmitFullReplace = `if (false) {
    } else {`
code = code.replace(handleSubmitFullTarget, handleSubmitFullReplace);

const renderModalCode = `
      {/* Simple Edit Modal */}
      {simpleEditOrder && (
        <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn" onClick={() => setSimpleEditOrder(null)}>
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-md border border-stone-200 animate-scaleIn" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 mb-4">
              <h3 className="text-lg font-serif text-stone-900">✏️ Edit Order</h3>
              <button onClick={() => setSimpleEditOrder(null)} className="text-stone-400 hover:text-stone-600">
                <X size={18} />
              </button>
            </div>
            
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-stone-600 font-medium mb-1">Status</label>
                  <select 
                    value={simpleEditOrder.status} 
                    onChange={e => setSimpleEditOrder({...simpleEditOrder, status: e.target.value as any})}
                    className="w-full border-stone-300 rounded-lg px-3 py-2 border text-sm"
                  >
                    <option value="Placed">Placed</option>
                    <option value="Crocheting">Crocheting</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-stone-600 font-medium mb-1">Price ($)</label>
                  <input 
                    type="number" 
                    value={simpleEditOrder.customPrice ?? ''}
                    onChange={e => setSimpleEditOrder({...simpleEditOrder, customPrice: parseFloat(e.target.value) || undefined})}
                    className="w-full border-stone-300 rounded-lg px-3 py-2 border text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-stone-600 font-medium mb-1">Customer Name</label>
                <input 
                  type="text" 
                  value={simpleEditOrder.customerName || ''}
                  onChange={e => setSimpleEditOrder({...simpleEditOrder, customerName: e.target.value})}
                  className="w-full border-stone-300 rounded-lg px-3 py-2 border text-sm"
                />
              </div>

              <div>
                <label className="block text-stone-600 font-medium mb-1">Email / Contact</label>
                <input 
                  type="text" 
                  value={simpleEditOrder.customerContact || ''}
                  onChange={e => setSimpleEditOrder({...simpleEditOrder, customerContact: e.target.value})}
                  className="w-full border-stone-300 rounded-lg px-3 py-2 border text-sm"
                />
              </div>

              <div>
                <label className="block text-stone-600 font-medium mb-1">Notes</label>
                <textarea 
                  value={simpleEditOrder.notes || ''}
                  onChange={e => setSimpleEditOrder({...simpleEditOrder, notes: e.target.value})}
                  className="w-full border-stone-300 rounded-lg px-3 py-2 border text-sm h-24 resize-y"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-4 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setOrderToDelete(simpleEditOrder)}
                  className="px-3 py-2 text-red-600 hover:bg-red-50 font-medium rounded-lg transition-colors"
                >
                  Delete
                </button>
                <div className="flex gap-2">
                  <button onClick={() => setSimpleEditOrder(null)} className="px-4 py-2 text-stone-600 hover:bg-stone-100 font-medium rounded-lg transition-colors">
                    Cancel
                  </button>
                  <button 
                    onClick={() => {
                      updateOrder(simpleEditOrder.id, {
                        status: simpleEditOrder.status,
                        customPrice: simpleEditOrder.customPrice,
                        customerName: simpleEditOrder.customerName,
                        customerContact: simpleEditOrder.customerContact,
                        notes: simpleEditOrder.notes
                      });
                      setSimpleEditOrder(null);
                      setSortToastMessage('✓ Order Updated');
                      setTimeout(() => setSortToastMessage(null), 2500);
                    }}
                    className="px-6 py-2 bg-stone-900 text-white font-medium rounded-lg hover:bg-stone-700 transition-colors"
                  >
                    Save
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
`;

code = code.replace(/\{emailModalOrder && \(/, renderModalCode + '\n      {emailModalOrder && (');

fs.writeFileSync('src/components/Orders.tsx', code);
