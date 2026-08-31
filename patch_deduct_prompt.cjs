const fs = require('fs');
let content = fs.readFileSync('src/components/ReadyMadeBagModal.tsx', 'utf-8');

const importStatement = `import { useAppContext } from '../store';`;
// We already have useAppContext

const newStates = `  const [showDeductPrompt, setShowDeductPrompt] = useState(false);
  const [deductItemsList, setDeductItemsList] = useState<any[]>([]);`;

if (!content.includes('showDeductPrompt')) {
  content = content.replace('const [isUploadingImage, setIsUploadingImage] = useState(false);', 'const [isUploadingImage, setIsUploadingImage] = useState(false);\n' + newStates);
  
  const submitLogic = `  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMaterial && stock && parseInt(stock) > 0) {
      // Calculate what to deduct
      const itemsToDeduct = [];
      if (selectedYarn) {
        itemsToDeduct.push({ name: selectedYarn.name, id: selectedYarn.id, qty: (selectedRecipe ? (selectedRecipe.variants?.[0]?.yarnQuantity || 2) : 1) * parseInt(stock) });
      }
      if (selectedRecipe && selectedRecipe.materials) {
        selectedRecipe.materials.forEach(rm => {
           const mat = materials.find(m => m.id === rm.materialId);
           if (mat && (!selectedYarn || mat.id !== selectedYarn.id)) {
              itemsToDeduct.push({ name: mat.name, id: mat.id, qty: rm.quantity * parseInt(stock) });
           }
        });
      }
      if (additions) {
        const items = additions.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
        items.forEach(item => {
          const matchMat = materials.find(m => 
            m.category !== 'Yarn' && 
            m.category !== 'Ready-Made Bags' && 
            m.unit !== 'bags' && 
            m.name.toLowerCase().includes(item)
          );
          if (matchMat) itemsToDeduct.push({ name: matchMat.name, id: matchMat.id, qty: 1 * parseInt(stock) });
        });
      }
      
      if (itemsToDeduct.length > 0) {
         setDeductItemsList(itemsToDeduct);
         setShowDeductPrompt(true);
         return;
      }
    }
    executeSave(false);
  };

  const executeSave = (shouldDeduct: boolean) => {`;

  content = content.replace('const handleSubmit = (e: React.FormEvent) => {', submitLogic);
  
  content = content.replace('onClose();\n  };', 'onClose();\n    if (shouldDeduct && !editingMaterial) {\n      deductItemsList.forEach(item => {\n        const mat = materials.find(m => m.id === item.id);\n        if (mat) {\n          updateMaterial(item.id, { stock: Math.max(0, (mat.stock || 0) - item.qty) });\n        }\n      });\n    }\n  };');

  const popupUI = `
    {showDeductPrompt && (
      <div className="absolute inset-0 z-50 bg-white/95 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mb-4">
          <ShoppingBag size={24} />
        </div>
        <h3 className="text-xl font-bold text-stone-900 mb-2">Deduct Materials?</h3>
        <p className="text-sm text-stone-600 mb-4 max-w-sm">
          You are adding <strong>{stock}</strong> ready-made bag(s). Do you want to automatically deduct the following materials from your inventory?
        </p>
        <div className="bg-stone-50 border border-stone-200 rounded-lg p-3 w-full max-w-sm mb-6 text-left max-h-32 overflow-y-auto">
          {deductItemsList.map((item, idx) => (
             <div key={idx} className="flex justify-between text-xs text-stone-700 mb-1 last:mb-0">
               <span className="font-medium truncate">{item.name}</span>
               <span className="font-bold shrink-0 ml-2">-{item.qty}</span>
             </div>
          ))}
        </div>
        <div className="flex gap-3 w-full max-w-sm">
          <button type="button" onClick={() => executeSave(false)} className="flex-1 px-4 py-2 bg-stone-200 hover:bg-stone-300 text-stone-800 font-bold rounded-xl transition-colors cursor-pointer">
            Skip
          </button>
          <button type="button" onClick={() => executeSave(true)} className="flex-1 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl shadow-sm transition-colors cursor-pointer">
            Yes, Deduct
          </button>
        </div>
      </div>
    )}
  `;

  content = content.replace('</form>', '</form>\n' + popupUI);
  
  fs.writeFileSync('src/components/ReadyMadeBagModal.tsx', content);
}
