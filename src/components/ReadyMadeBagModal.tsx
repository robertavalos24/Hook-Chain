import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useAppContext } from '../store';
import { X, Upload, ShoppingBag, Sparkles, Camera, DollarSign, TrendingUp, Check, AlertCircle } from 'lucide-react';
import { getMaterialBrandPremium, analyzeRecipePricing, calculateMarginPercent, calculate70PercentMarginPrice } from '../utils/pricing';
import { compressAndReadImage } from '../utils/imageUtils';
import { Material } from '../types';
import { resolveReadyMadeBagPhoto } from '../utils/bagPhotoResolver';
import { saveReadyMadeBagPhoto, getReadyMadeBagPhoto, removeReadyMadeBagPhoto, cleanImageUrl, handleImageErrorFallback } from '../utils/bagPhotoRegistry';

interface ReadyMadeBagModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveSuccess: (name: string) => void;
  editingMaterial?: Material | null;
}

export function ReadyMadeBagModal({ isOpen, onClose, onSaveSuccess, editingMaterial }: ReadyMadeBagModalProps) {
  const { recipes, materials, addMaterial, updateMaterial } = useAppContext();
  
  const [recipeId, setRecipeId] = useState('');
  const [yarnId, setYarnId] = useState('');
  const [additions, setAdditions] = useState('');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [cogsInput, setCogsInput] = useState('');
  const [stock, setStock] = useState('1');
  const [imageUrl, setImageUrl] = useState('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [showDeductPrompt, setShowDeductPrompt] = useState(false);
  const [deductItemsList, setDeductItemsList] = useState<any[]>([]);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const yarns = useMemo(() => materials.filter(m => m.category === 'Yarn' || m.unit === 'skeins'), [materials]);
  
  const availableAddons = useMemo(() => {
    return Array.from(new Set(
      materials
        .filter(m => m.category !== 'Yarn' && m.category !== 'Ready-Made Bags' && m.unit !== 'bags' && !m.name.toLowerCase().includes('ready-made'))
        .map(m => m.name)
    )).filter(Boolean);
  }, [materials]);

  // Sort base bag models alphabetically
  const activeRecipes = useMemo(() => {
    return recipes
      .filter(r => !r.isHidden)
      .sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }));
  }, [recipes]);

  const prevOpenRef = useRef(false);

  const selectedRecipe = useMemo(() => recipes.find(x => x.id === recipeId), [recipes, recipeId]);
  const selectedYarn = useMemo(() => materials.find(x => x.id === yarnId), [materials, yarnId]);

  // Calculate base materials cost (COGS) dynamically
  const calculatedCogs = useMemo(() => {
    if (!selectedRecipe) {
      return selectedYarn ? (selectedYarn.unitCost || 0) : 0;
    }
    const analysis = analyzeRecipePricing(selectedRecipe, selectedYarn, materials);
    let totalCogs = analysis.selectedYarnCogs;
    
    // Add additions cost if any
    if (additions) {
      const items = additions.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
      items.forEach(item => {
        const matchMat = materials.find(m => 
          m.category !== 'Yarn' && 
          m.category !== 'Ready-Made Bags' && 
          m.unit !== 'bags' && 
          m.name.toLowerCase().includes(item)
        );
        if (matchMat && matchMat.unitCost) {
          totalCogs += matchMat.unitCost;
        }
      });
    }
    return parseFloat(totalCogs.toFixed(2));
  }, [selectedRecipe, selectedYarn, materials, additions]);

  const autoResolvedPhoto = useMemo(() => {
    return resolveReadyMadeBagPhoto({
      name,
      description: [
        selectedRecipe ? `Base Bag: ${selectedRecipe.name}` : '',
        selectedYarn ? `Color/Yarn: ${selectedYarn.name}` : '',
        additions ? `Additions: ${additions}` : ''
      ].filter(Boolean).join('\n')
    }, recipes, materials);
  }, [name, selectedRecipe, selectedYarn, additions, recipes, materials]);

  useEffect(() => {
    // Only initialize form fields when the modal transitions from closed to open
    if (!prevOpenRef.current && isOpen) {
      if (editingMaterial) {
        setName(editingMaterial.name || '');
        const retailPriceVal = editingMaterial.retailSurcharge || (editingMaterial.unitCost || 0);
        setPrice(retailPriceVal > 0 ? retailPriceVal.toString() : '');
        setStock(editingMaterial.stock?.toString() || '1');
        const storedPhoto = getReadyMadeBagPhoto(editingMaterial.id, editingMaterial.name);
        setImageUrl(storedPhoto || editingMaterial.imageUrl || '');
        
        const desc = editingMaterial.description || '';
        const lines = desc.split('\n');
        
        let foundBase = '';
        let foundYarn = '';
        let foundAdditions = '';
        
        for (const line of lines) {
           if (line.startsWith('Base Bag: ')) {
               const rName = line.replace('Base Bag: ', '');
               const r = recipes.find(x => x.name === rName);
               if (r) foundBase = r.id;
           } else if (line.startsWith('Color/Yarn: ')) {
               const yName = line.replace('Color/Yarn: ', '');
               const y = materials.find(x => x.name === yName);
               if (y) foundYarn = y.id;
           } else if (line.startsWith('Additions: ')) {
               foundAdditions = line.replace('Additions: ', '');
           }
        }
        setRecipeId(foundBase);
        setYarnId(foundYarn);
        setAdditions(foundAdditions);

        // Prepopulate COGS: if unitCost > 0 and not equal to retail price, use it; else leave empty to use calculated
        if (typeof editingMaterial.unitCost === 'number' && editingMaterial.unitCost !== editingMaterial.retailSurcharge) {
          setCogsInput(editingMaterial.unitCost.toString());
        } else {
          setCogsInput('');
        }
      } else {
        setRecipeId('');
        setYarnId('');
        setAdditions('');
        setName('');
        setPrice('');
        setCogsInput('');
        setStock('1');
        setImageUrl('');
      }
    }
    prevOpenRef.current = isOpen;
  }, [isOpen, editingMaterial?.id]);

  if (!isOpen) return null;

  const handleRecipeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const rid = e.target.value;
    setRecipeId(rid);
    const r = recipes.find(x => x.id === rid);
    if (r) {
      const currentNameWithoutYarn = name.split(' - ')[0];
      if (!name || name === currentNameWithoutYarn) {
         // try to preserve yarn name if present
         const y = materials.find(m => m.id === yarnId);
         const yName = y ? (y.name.replace(/yarn/i, '').trim()) : '';
         setName(yName ? `${r.name} - ${yName}` : r.name);
      } else if (!name) {
         setName(r.name);
      }
      
      const rPrice = r.retailPrice || 0;
      const y = materials.find(m => m.id === yarnId);
      const yPrem = y ? getMaterialBrandPremium(y) : 0;
      setPrice((rPrice + yPrem).toString());

      // Auto update COGS if not manually set
      const analysis = analyzeRecipePricing(r, y, materials);
      setCogsInput(analysis.selectedYarnCogs.toFixed(2));
    }
  };

  const handleYarnChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const yid = e.target.value;
    setYarnId(yid);
    const y = materials.find(m => m.id === yid);
    const r = recipes.find(x => x.id === recipeId);
    
    if (y) {
      const yName = y.name.replace(/yarn/i, '').trim();
      if (r && (!name || name.startsWith(r.name))) {
         setName(`${r.name} - ${yName}`);
      }
      
      const rPrice = r?.retailPrice || 0;
      const yPrem = getMaterialBrandPremium(y);
      setPrice((rPrice + yPrem).toString());

      if (r) {
        const analysis = analyzeRecipePricing(r, y, materials);
        setCogsInput(analysis.selectedYarnCogs.toFixed(2));
      }
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setIsUploadingImage(true);
      try {
        const compressed = await compressAndReadImage(file, 900, 900, 0.85);
        setImageUrl(compressed);
      } catch (err) {
        console.warn('Could not compress image, falling back to basic reader', err);
        const reader = new FileReader();
        reader.onloadend = () => {
          setImageUrl(reader.result as string);
        };
        reader.readAsDataURL(file);
      } finally {
        setIsUploadingImage(false);
      }
    }
  };

  // Financial calculations for live card
  const effectivePrice = parseFloat(price) || 0;
  const effectiveCogs = cogsInput.trim() !== '' ? (parseFloat(cogsInput) || 0) : calculatedCogs;
  const effectiveProfit = Math.max(0, effectivePrice - effectiveCogs);
  const effectiveMargin = calculateMarginPercent(effectivePrice, effectiveCogs);
  const min70Price = calculate70PercentMarginPrice(effectiveCogs);
  const isHealthyMargin = effectiveMargin >= 70.0;

    const handleSubmit = (e: React.FormEvent) => {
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

  const executeSave = (shouldDeduct: boolean) => {
    const finalPrice = parseFloat(price) || 0;
    const finalCogs = effectiveCogs;
    
    const r = recipes.find(x => x.id === recipeId);
    const y = materials.find(m => m.id === yarnId);
    
    const generatedDescription = [
      r ? `Base Bag: ${r.name}` : '',
      y ? `Color/Yarn: ${y.name}` : '',
      additions ? `Additions: ${additions}` : ''
    ].filter(Boolean).join('\n');
    
    const finalName = name.trim() || 'Ready-Made Bag';
    const hasUserUploadedPhoto = Boolean(imageUrl && imageUrl.trim());
    
    let finalImageUrl: string | undefined = undefined;
    if (hasUserUploadedPhoto) {
      finalImageUrl = cleanImageUrl(imageUrl.trim()) || undefined;
      if (finalImageUrl) {
        const bagId = editingMaterial ? editingMaterial.id : '';
        saveReadyMadeBagPhoto(bagId, finalName, finalImageUrl);
      }
    } else if (editingMaterial) {
      removeReadyMadeBagPhoto(editingMaterial.id, finalName);
    }
    
    if (editingMaterial) {
      updateMaterial(editingMaterial.id, {
        name: finalName,
        category: 'Ready-Made Bags',
        stock: parseInt(stock) || 0,
        unitCost: finalCogs,
        retailSurcharge: finalPrice,
        description: generatedDescription,
        imageUrl: finalImageUrl,
      });
      onSaveSuccess(finalName);
    } else {
      addMaterial({
        name: finalName,
        category: 'Ready-Made Bags',
        unitCost: finalCogs,
        stock: parseInt(stock) || 1,
        unit: 'bags',
        retailSurcharge: finalPrice,
        description: generatedDescription,
        imageUrl: finalImageUrl,
        lowStockThreshold: 0
      });
      onSaveSuccess(finalName);
    }
    
    onClose();
    if (shouldDeduct && !editingMaterial) {
      deductItemsList.forEach(item => {
        const mat = materials.find(m => m.id === item.id);
        if (mat) {
          updateMaterial(item.id, { stock: Math.max(0, (mat.stock || 0) - item.qty) });
        }
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/50 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-xl border border-stone-200 w-full max-w-lg my-auto relative overflow-hidden flex flex-col max-h-[90vh]">
        <div className="p-6 border-b border-stone-100 flex items-center justify-between shrink-0 bg-stone-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shadow-sm border border-rose-200/50">
              <ShoppingBag size={20} />
            </div>
            <div>
              <h2 className="text-xl font-serif font-bold text-stone-900">{editingMaterial ? 'Edit Ready-Made Bag' : 'Add Ready-Made Bag'}</h2>
              <p className="text-xs font-medium text-stone-500">{editingMaterial ? 'Update pricing, material costs, and stock' : 'Add a completed bag with accurate material costs'}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-stone-400 hover:text-stone-600 hover:bg-stone-100 rounded-full transition-colors cursor-pointer">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          <form id="ready-made-form" onSubmit={handleSubmit} className="space-y-5">
            {/* Base Bag & Color */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">Base Bag / Model</label>
                <select
                  value={recipeId}
                  onChange={handleRecipeChange}
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500"
                >
                  <option value="">-- Select Base Bag --</option>
                  {activeRecipes.map(r => (
                    <option key={r.id} value={r.id}>{r.name} (${r.retailPrice})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">Color / Yarn</label>
                <select
                  value={yarnId}
                  onChange={handleYarnChange}
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500"
                >
                  <option value="">-- Select Yarn --</option>
                  {yarns.map(y => (
                    <option key={y.id} value={y.id}>{y.name} {getMaterialBrandPremium(y) > 0 ? `(+${getMaterialBrandPremium(y)})` : ''}</option>
                  ))}
                </select>
              </div>

              {selectedRecipe && (
                <div className="sm:col-span-2 bg-stone-50 border border-stone-200/80 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <span className="font-bold text-stone-800 uppercase tracking-wider block text-[10px]">Model Reference Recipe Costs</span>
                    <p className="text-stone-500 font-medium">Selected base model specifications from master recipe catalog.</p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0 font-mono">
                    <div className="bg-white px-3 py-1.5 rounded-xl border border-stone-200 shadow-2xs text-center">
                      <span className="text-[9px] text-stone-400 uppercase font-bold block">Recipe Price</span>
                      <span className="font-bold text-stone-900 text-sm">${(selectedRecipe.retailPrice || 0).toFixed(2)}</span>
                    </div>
                    <div className="bg-white px-3 py-1.5 rounded-xl border border-stone-200 shadow-2xs text-center">
                      <span className="text-[9px] text-stone-400 uppercase font-bold block">Recipe Materials</span>
                      <span className="font-bold text-purple-800 text-sm">${calculatedCogs.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Listing Title */}
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">Listing Title</label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g. Sam Clutch - Blush Pink"
                required
                className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-bold text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500"
              />
            </div>

            {/* Price & Materials Cost (COGS) */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">Sale Price ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={price}
                  onChange={e => setPrice(e.target.value)}
                  placeholder="0.00"
                  required
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-bold text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
                    Materials Cost ($)
                  </label>
                  {calculatedCogs > 0 && (
                    <button
                      type="button"
                      onClick={() => setCogsInput(calculatedCogs.toFixed(2))}
                      className="text-[10px] text-purple-700 hover:text-purple-900 font-semibold cursor-pointer underline"
                      title="Reset to recipe materials cost"
                    >
                      Auto (${calculatedCogs.toFixed(2)})
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={cogsInput}
                  onChange={e => setCogsInput(e.target.value)}
                  placeholder={calculatedCogs > 0 ? calculatedCogs.toFixed(2) : "0.00"}
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-bold text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500"
                />
              </div>
            </div>

            {/* Live Financial & Margin Breakdown Card */}
            <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-stone-700 uppercase tracking-wider">Profit & Margin Analysis</span>
                <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md ${
                  isHealthyMargin 
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' 
                    : 'bg-amber-100 text-amber-800 border border-amber-200'
                }`}>
                  {isHealthyMargin ? <Check size={11} className="stroke-[3]" /> : <AlertCircle size={11} />}
                  {isHealthyMargin ? `${effectiveMargin.toFixed(0)}% Healthy Margin` : `${effectiveMargin.toFixed(0)}% (Below 70% Target)`}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-stone-200/60 text-center">
                <div>
                  <span className="text-[10px] text-stone-400 uppercase font-bold block">Retail Price</span>
                  <span className="text-sm font-bold text-stone-900 font-mono">${effectivePrice.toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-[10px] text-stone-400 uppercase font-bold block">Materials (COGS)</span>
                  <span className="text-sm font-bold text-stone-700 font-mono">${effectiveCogs.toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-[10px] text-stone-400 uppercase font-bold block">Est. Net Profit</span>
                  <span className={`text-sm font-bold font-mono ${effectiveProfit > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                    +${effectiveProfit.toFixed(2)}
                  </span>
                </div>
              </div>

              {effectiveCogs > 0 && !isHealthyMargin && (
                <p className="text-[11px] text-amber-800 mt-2.5 pt-2 border-t border-amber-200/60 font-medium">
                  💡 Tip: A retail price of <strong>${min70Price.toFixed(2)}</strong> is recommended to maintain a 70%+ gross margin.
                </p>
              )}
            </div>

            {/* Stock Quantity */}
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">Stock Quantity</label>
              <input
                type="number"
                step="1"
                min="0"
                value={stock}
                onChange={e => setStock(e.target.value)}
                required
                className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500"
              />
            </div>

            {/* Additions */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">Additions / Mods (Optional)</label>
                {availableAddons.length > 0 && (
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) {
                        setAdditions(prev => prev ? `${prev}, ${e.target.value}` : e.target.value);
                      }
                    }}
                    className="text-[10px] uppercase font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                  >
                    <option value="">+ Quick Add</option>
                    {availableAddons.map(addon => (
                      <option key={addon} value={addon}>{addon}</option>
                    ))}
                  </select>
                )}
              </div>
              <input
                type="text"
                value={additions}
                onChange={e => setAdditions(e.target.value)}
                placeholder="e.g. Added pearl chain, Sequins, Extra wide base"
                className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500"
              />
            </div>

            {/* Image Upload */}
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                Authentic Bag Photograph
              </label>
              
              {imageUrl ? (
                <div className="relative rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/50 p-3 flex items-center gap-4">
                  <div className="relative w-24 h-24 rounded-xl overflow-hidden border border-emerald-200 shadow-sm shrink-0 bg-white">
                    <img 
                      src={cleanImageUrl(imageUrl) || undefined} 
                      alt="Bag Preview" 
                      className="w-full h-full object-contain p-2"
                      referrerPolicy="no-referrer"
                      onError={handleImageErrorFallback}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 mb-1">
                      <span>✓</span> Custom Photo Uploaded
                    </div>
                    <p className="text-[11px] text-stone-500 mb-2 truncate">
                      {imageUrl.startsWith('data:') ? 'Custom camera/gallery photo attached' : imageUrl}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        disabled={isUploadingImage}
                        className="px-2.5 py-1 text-xs font-semibold text-stone-700 bg-white hover:bg-stone-100 rounded-lg border border-stone-200 transition-colors shadow-2xs cursor-pointer"
                      >
                        Replace Photo
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setImageUrl('');
                          if (editingMaterial) {
                            removeReadyMadeBagPhoto(editingMaterial.id, name.trim());
                          }
                        }}
                        className="px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg border border-rose-200 transition-colors cursor-pointer"
                      >
                        Remove Photo
                      </button>
                    </div>
                  </div>
                </div>
              ) : autoResolvedPhoto.imageUrl ? (
                <div className="relative rounded-2xl border border-stone-200 bg-stone-50/90 p-3 flex items-center gap-4">
                  <div className="relative w-24 h-24 rounded-xl overflow-hidden border border-stone-200 shadow-sm shrink-0 bg-white">
                    <img 
                      src={autoResolvedPhoto.imageUrl || undefined} 
                      alt="Catalog Match Preview" 
                      className={`w-full h-full object-contain p-2 ${autoResolvedPhoto.filterClass}`}
                      referrerPolicy="no-referrer"
                      onError={handleImageErrorFallback}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-purple-800 mb-0.5">
                      <Sparkles size={13} className="text-purple-600" />
                      <span>Studio Catalog Photo Auto-Selected</span>
                    </div>
                    <p className="text-[11px] text-stone-500 mb-2">
                      {autoResolvedPhoto.colorName ? `Matches colorway: ${autoResolvedPhoto.colorName}` : autoResolvedPhoto.baseRecipeName || 'Matches bag model'}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        disabled={isUploadingImage}
                        className="px-2.5 py-1.5 text-xs font-bold text-stone-800 bg-white hover:bg-stone-100 rounded-lg border border-stone-200 transition-colors shadow-2xs cursor-pointer flex items-center gap-1"
                      >
                        <Camera size={12} />
                        <span>Upload Custom Photo</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div 
                  onClick={() => imageInputRef.current?.click()}
                  className="border-2 border-dashed border-stone-300 hover:border-stone-400 bg-stone-50/70 hover:bg-stone-50 rounded-2xl p-4 text-center cursor-pointer transition-colors flex flex-col items-center justify-center gap-2"
                >
                  <div className="w-10 h-10 rounded-xl bg-white shadow-2xs border border-stone-200 flex items-center justify-center text-stone-600">
                    {isUploadingImage ? (
                      <div className="w-5 h-5 border-2 border-stone-400 border-t-stone-800 rounded-full animate-spin" />
                    ) : (
                      <Upload size={18} />
                    )}
                  </div>
                  <div>
                    <span className="text-xs font-bold text-stone-800">Tap to Take Photo or Upload</span>
                    <p className="text-[11px] text-stone-400 mt-0.5">Supports camera capture on iPad, iPhone, and desktop</p>
                  </div>
                </div>
              )}

              <input
                type="file"
                ref={imageInputRef}
                onChange={handleImageUpload}
                accept="image/*"
                className="hidden"
              />

              <div className="mt-2 flex items-center gap-2 text-[11px] text-stone-400">
                <span>Or paste direct URL:</span>
                <input
                  type="text"
                  value={imageUrl.startsWith('data:') ? '' : imageUrl}
                  onChange={e => setImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 bg-transparent border-b border-stone-200 focus:border-stone-500 outline-none text-stone-700 px-1 py-0.5 text-xs font-medium"
                />
              </div>
            </div>

          </form>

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
  
        </div>

        <div className="p-6 border-t border-stone-100 bg-stone-50/50 shrink-0 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl font-medium text-sm text-stone-600 hover:bg-stone-200 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="ready-made-form"
            className="px-5 py-2.5 rounded-xl font-bold text-sm bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition-colors cursor-pointer flex items-center gap-2"
          >
            <ShoppingBag size={16} />
            {editingMaterial ? 'Save Changes' : 'Add to Inventory'}
          </button>
        </div>
      </div>
    </div>
  );
}
