import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useAppContext, findMaterial } from '../store';
import { 
  X, 
  Upload, 
  ShoppingBag, 
  Sparkles, 
  Camera, 
  DollarSign, 
  TrendingUp, 
  Check, 
  AlertCircle, 
  Plus, 
  Trash2, 
  Package, 
  Layers, 
  RotateCcw,
  Tag,
  Image as ImageIcon
} from 'lucide-react';
import { 
  getMaterialBrandPremium, 
  isPremiumYarn, 
  analyzeRecipePricing, 
  calculateMarginPercent, 
  calculate70PercentMarginPrice 
} from '../utils/pricing';
import { compressAndReadImage } from '../utils/imageUtils';
import { Material } from '../types';
import { resolveReadyMadeBagPhoto } from '../utils/bagPhotoResolver';
import { 
  saveReadyMadeBagPhoto, 
  getReadyMadeBagPhoto, 
  removeReadyMadeBagPhoto, 
  cleanImageUrl, 
  handleImageErrorFallback,
  getReadyMadeMultiPhotos,
  saveReadyMadeMultiPhotos
} from '../utils/bagPhotoRegistry';
import { BagPhotoPickerModal, SelectablePhotoItem } from './BagPhotoPickerModal';

export interface UsedMaterialItem {
  id: string;
  materialId?: string;
  name: string;
  quantity: number;
  unitCost: number;
  unit?: string;
  category?: string;
  isYarn?: boolean;
  isRecipeDefault?: boolean;
}

interface ReadyMadeBagModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveSuccess: (name: string) => void;
  editingMaterial?: Material | null;
}

export function ReadyMadeBagModal({ isOpen, onClose, onSaveSuccess, editingMaterial }: ReadyMadeBagModalProps) {
  const { recipes, materials, addMaterial, updateMaterial } = useAppContext();
  
  const [retailType, setRetailType] = useState<'bag' | 'strap' | 'handle'>('bag');
  const [recipeId, setRecipeId] = useState('');
  const [yarnId, setYarnId] = useState('');
  const [additions, setAdditions] = useState('');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [cogsInput, setCogsInput] = useState('');
  const [stock, setStock] = useState('1');
  const [imageUrl, setImageUrl] = useState('');
  const [galleryUrls, setGalleryUrls] = useState<string[]>([]);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isPhotoPickerOpen, setIsPhotoPickerOpen] = useState(false);
  const [showDeductPrompt, setShowDeductPrompt] = useState(false);
  const [deductItemsList, setDeductItemsList] = useState<any[]>([]);
  const [selectedAddMaterialId, setSelectedAddMaterialId] = useState('');
  const [usedMaterials, setUsedMaterials] = useState<UsedMaterialItem[]>([]);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const yarns = useMemo(() => materials.filter(m => m.category === 'Yarn' || m.unit === 'skeins'), [materials]);
  
  const hardwareAndTrims = useMemo(() => {
    return materials.filter(m => 
      m.category !== 'Ready-Made Bags' && 
      m.unit !== 'bags' && 
      !m.name.toLowerCase().includes('ready-made')
    );
  }, [materials]);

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

  // Check if chosen yarn is premium
  const isSelectedYarnPremium = useMemo(() => {
    if (!selectedYarn) return false;
    return isPremiumYarn(selectedYarn) || getMaterialBrandPremium(selectedYarn) > 0;
  }, [selectedYarn]);

  const selectedYarnPremiumAmount = useMemo(() => {
    if (!selectedYarn) return 0;
    return getMaterialBrandPremium(selectedYarn);
  }, [selectedYarn]);

  // Calculate sum of all materials currently listed in usedMaterials
  const totalMaterialsUsedCost = useMemo(() => {
    if (usedMaterials.length === 0) {
      if (!selectedRecipe) {
        return selectedYarn ? (selectedYarn.unitCost || 0) : 0;
      }
      const analysis = analyzeRecipePricing(selectedRecipe, selectedYarn, materials);
      return analysis.selectedYarnCogs;
    }
    const sum = usedMaterials.reduce((acc, item) => acc + ((item.quantity || 0) * (item.unitCost || 0)), 0);
    return parseFloat(sum.toFixed(2));
  }, [usedMaterials, selectedRecipe, selectedYarn, materials]);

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

  // Helper to build default usedMaterials list from a recipe + yarn
  const buildDefaultMaterialsList = (recipe?: typeof recipes[0], yarn?: Material, extraAdditions?: string): UsedMaterialItem[] => {
    const items: UsedMaterialItem[] = [];

    // 1. Yarn component
    if (yarn) {
      let yarnQty = 2;
      if (recipe) {
        const analysis = analyzeRecipePricing(recipe, yarn, materials);
        yarnQty = analysis.totalYarnQuantity || 2;
      }
      items.push({
        id: `yarn-${yarn.id}`,
        materialId: yarn.id,
        name: yarn.name,
        quantity: yarnQty,
        unitCost: yarn.unitCost || 0,
        unit: yarn.unit || 'skeins',
        category: 'Yarn',
        isYarn: true,
        isRecipeDefault: true
      });
    }

    // 2. Recipe hardware & materials (excluding recipe's default yarn if a custom yarn is selected)
    if (recipe && recipe.materials) {
      recipe.materials.forEach(rm => {
        const mat = materials.find(m => m.id === rm.materialId);
        if (!mat) return;

        const isMatYarn = mat.category === 'Yarn' || mat.unit === 'skeins' || mat.name.toLowerCase().includes('yarn') || mat.name.toLowerCase().includes('skein');

        // If a specific yarn was selected/provided, DO NOT include the recipe's default yarn as an extra material
        if (yarn && isMatYarn) {
          return;
        }

        // If no yarn was selected, but the recipe includes a yarn material, include it as the yarn component
        if (!yarn && isMatYarn) {
          items.push({
            id: `yarn-${mat.id}`,
            materialId: mat.id,
            name: mat.name,
            quantity: rm.quantity,
            unitCost: mat.unitCost || 0,
            unit: mat.unit || 'skeins',
            category: 'Yarn',
            isYarn: true,
            isRecipeDefault: true
          });
          return;
        }

        // Non-yarn materials (hardware, liners, straps, buckles, etc.)
        items.push({
          id: `rec-${rm.materialId}`,
          materialId: rm.materialId,
          name: mat.name,
          quantity: rm.quantity,
          unitCost: mat.unitCost || 0,
          unit: mat.unit || 'units',
          category: mat.category || 'Hardware',
          isRecipeDefault: true
        });
      });
    }

    // 3. Additions
    if (extraAdditions) {
      const extraItems = extraAdditions.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
      extraItems.forEach((extra, idx) => {
        const matchMat = materials.find(m => 
          m.category !== 'Yarn' && 
          m.category !== 'Ready-Made Bags' && 
          m.unit !== 'bags' && 
          !m.name.toLowerCase().includes('yarn') &&
          m.name.toLowerCase().includes(extra)
        );
        if (matchMat) {
          items.push({
            id: `addon-${matchMat.id}-${idx}`,
            materialId: matchMat.id,
            name: matchMat.name,
            quantity: 1,
            unitCost: matchMat.unitCost || 0,
            unit: matchMat.unit || 'units',
            category: matchMat.category || 'Additions',
            isRecipeDefault: false
          });
        }
      });
    }

    return items;
  };

  useEffect(() => {
    // Only initialize form fields when modal opens
    if (!prevOpenRef.current && isOpen) {
      if (editingMaterial) {
        setName(editingMaterial.name || '');
        const retailPriceVal = editingMaterial.retailSurcharge || (editingMaterial.unitCost || 0);
        setPrice(retailPriceVal > 0 ? retailPriceVal.toString() : '');
        setStock(editingMaterial.stock?.toString() || '1');
        const storedPhoto = getReadyMadeBagPhoto(editingMaterial.id, editingMaterial.name);
        setImageUrl(storedPhoto || editingMaterial.imageUrl || '');
        const storedGallery = getReadyMadeMultiPhotos(editingMaterial.id);
        setGalleryUrls(storedGallery || []);
        
        // Infer retailType
        const editNameLower = (editingMaterial.name || '').toLowerCase();
        const inferredType = editingMaterial.retailType || 
          (editNameLower.includes('strap') ? 'strap' : 
           editNameLower.includes('handle') ? 'handle' : 'bag');
        setRetailType(inferredType);

        const desc = editingMaterial.description || '';
        const lines = desc.split('\n');
        
        let foundBase = '';
        let foundYarn = '';
        let foundAdditions = '';
        
        for (const line of lines) {
           if (line.startsWith('Base Bag: ')) {
               const rName = line.replace('Base Bag: ', '').trim();
               const r = recipes.find(x => x.name.toLowerCase() === rName.toLowerCase());
               if (r) foundBase = r.id;
           } else if (line.startsWith('Color/Yarn: ')) {
               const yName = line.replace('Color/Yarn: ', '').trim();
               const y = materials.find(x => x.name.toLowerCase() === yName.toLowerCase() || (x.category === 'Yarn' && x.name.toLowerCase().includes(yName.toLowerCase())));
               if (y) foundYarn = y.id;
           } else if (line.startsWith('Additions: ')) {
               foundAdditions = line.replace('Additions: ', '').trim();
           }
        }

        // Infer if not in description
        if (!foundBase && editingMaterial.name) {
          const parts = editingMaterial.name.split(' - ');
          const firstPart = parts[0]?.trim();
          const r = recipes.find(x => x.name.toLowerCase() === firstPart?.toLowerCase() || editingMaterial.name.toLowerCase().startsWith(x.name.toLowerCase()));
          if (r) foundBase = r.id;
          if (!foundYarn && parts.length > 1) {
            const yarnNamePart = parts.slice(1).join(' - ').trim();
            const y = materials.find(x => (x.category === 'Yarn' || x.unit === 'skeins') && x.name.toLowerCase().includes(yarnNamePart.toLowerCase()));
            if (y) foundYarn = y.id;
          }
        }

        setRecipeId(foundBase);
        setYarnId(foundYarn);
        setAdditions(foundAdditions);

        const rObj = recipes.find(x => x.id === foundBase);
        const yObj = materials.find(x => x.id === foundYarn);

        let initialMaterials: UsedMaterialItem[] = [];
        if (editingMaterial.usedMaterials && Array.isArray(editingMaterial.usedMaterials) && editingMaterial.usedMaterials.length > 0) {
          // If the user previously customized used materials, load them
          // Clean up any extra/stale yarn if a specific yarn is selected so Beige is never retained
          if (yObj) {
            initialMaterials = editingMaterial.usedMaterials.filter(item => {
              const isItemYarn = item.isYarn || item.category === 'Yarn' || item.unit === 'skeins' || (item.name && item.name.toLowerCase().includes('yarn'));
              if (isItemYarn) {
                return item.materialId === yObj.id || item.name.toLowerCase() === yObj.name.toLowerCase();
              }
              return true;
            });
            // If the selected yarn wasn't in the saved list, add it
            if (!initialMaterials.some(item => item.materialId === yObj.id)) {
              let yarnQty = 2;
              if (rObj) {
                const analysis = analyzeRecipePricing(rObj, yObj, materials);
                yarnQty = analysis.totalYarnQuantity || 2;
              }
              initialMaterials.unshift({
                id: `yarn-${yObj.id}`,
                materialId: yObj.id,
                name: yObj.name,
                quantity: yarnQty,
                unitCost: yObj.unitCost || 0,
                unit: yObj.unit || 'skeins',
                category: 'Yarn',
                isYarn: true,
                isRecipeDefault: true
              });
            }
          } else {
            initialMaterials = [...editingMaterial.usedMaterials];
          }
        } else {
          initialMaterials = buildDefaultMaterialsList(rObj, yObj, foundAdditions);
        }

        // Additional safeguard: if a yarn is selected, ensure other yarns (e.g. Beige) are never present in initialMaterials
        if (yObj) {
          initialMaterials = initialMaterials.filter(item => {
            const isItemYarn = item.isYarn || item.category === 'Yarn' || item.unit === 'skeins' || (item.name && item.name.toLowerCase().includes('yarn'));
            if (isItemYarn) {
              return item.materialId === yObj.id || item.name.toLowerCase() === yObj.name.toLowerCase();
            }
            return true;
          });
        }

        setUsedMaterials(initialMaterials);

        // Prepopulate COGS: if unitCost > 0 and not equal to retail price, use it; else use initial materials sum
        if (typeof editingMaterial.unitCost === 'number' && editingMaterial.unitCost > 0 && editingMaterial.unitCost !== editingMaterial.retailSurcharge) {
          setCogsInput(editingMaterial.unitCost.toFixed(2));
        } else if (initialMaterials.length > 0) {
          const sum = initialMaterials.reduce((acc, it) => acc + (it.quantity * it.unitCost), 0);
          setCogsInput(sum.toFixed(2));
        } else {
          setCogsInput('');
        }
      } else {
        setRetailType('bag');
        setRecipeId('');
        setYarnId('');
        setAdditions('');
        setName('');
        setPrice('');
        setCogsInput('');
        setStock('1');
        setImageUrl('');
        setGalleryUrls([]);
        setUsedMaterials([]);
      }
    }
    prevOpenRef.current = isOpen;
  }, [isOpen, editingMaterial?.id]);

  if (!isOpen) return null;

  const handleRecipeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const rid = e.target.value;
    setRecipeId(rid);
    const r = recipes.find(x => x.id === rid);
    const y = materials.find(m => m.id === yarnId);
    
    if (r) {
      const currentNameWithoutYarn = name.split(' - ')[0];
      if (!name || name === currentNameWithoutYarn) {
         const yName = y ? (y.name.replace(/yarn/i, '').trim()) : '';
         setName(yName ? `${r.name} - ${yName}` : r.name);
      } else if (!name) {
         setName(r.name);
      }
      
      // Set the retail sale price to the recipe retail price (+ yarn premium if premium yarn)
      // DO NOT add materials cost to the sale price!
      const rPrice = r.retailPrice || 0;
      const yPrem = y ? getMaterialBrandPremium(y) : 0;
      setPrice((rPrice + yPrem).toString());

      // Update actual materials list
      const newMaterials = buildDefaultMaterialsList(r, y, additions);
      setUsedMaterials(newMaterials);
      const sum = newMaterials.reduce((acc, it) => acc + (it.quantity * it.unitCost), 0);
      setCogsInput(sum.toFixed(2));
    } else {
      const newMaterials = buildDefaultMaterialsList(undefined, y, additions);
      setUsedMaterials(newMaterials);
      const sum = newMaterials.reduce((acc, it) => acc + (it.quantity * it.unitCost), 0);
      setCogsInput(sum > 0 ? sum.toFixed(2) : '');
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
      
      // Update price: recipe retail price (+ yarn premium if premium yarn)
      // DO NOT add materials cost to the sale price!
      const rPrice = r?.retailPrice || 0;
      const yPrem = getMaterialBrandPremium(y);
      if (rPrice > 0) {
        setPrice((rPrice + yPrem).toString());
      }

      // Update actual materials list
      const newMaterials = buildDefaultMaterialsList(r, y, additions);
      setUsedMaterials(newMaterials);
      const sum = newMaterials.reduce((acc, it) => acc + (it.quantity * it.unitCost), 0);
      setCogsInput(sum.toFixed(2));
    } else {
      const newMaterials = buildDefaultMaterialsList(r, undefined, additions);
      setUsedMaterials(newMaterials);
      const sum = newMaterials.reduce((acc, it) => acc + (it.quantity * it.unitCost), 0);
      setCogsInput(sum > 0 ? sum.toFixed(2) : '');
    }
  };

  // Add an additional material from inventory into usedMaterials
  const handleAddMaterialItem = (materialId: string) => {
    if (!materialId) return;
    const mat = materials.find(m => m.id === materialId);
    if (!mat) return;

    const newItem: UsedMaterialItem = {
      id: `custom-${mat.id}-${Date.now()}`,
      materialId: mat.id,
      name: mat.name,
      quantity: 1,
      unitCost: mat.unitCost || 0,
      unit: mat.unit || 'units',
      category: mat.category || 'Hardware',
      isRecipeDefault: false
    };

    const updated = [...usedMaterials, newItem];
    setUsedMaterials(updated);
    const sum = updated.reduce((acc, it) => acc + (it.quantity * it.unitCost), 0);
    setCogsInput(sum.toFixed(2));
    setSelectedAddMaterialId('');
  };

  const handleUpdateMaterialQty = (id: string, qty: number) => {
    const updated = usedMaterials.map(it => it.id === id ? { ...it, quantity: Math.max(0, qty) } : it);
    setUsedMaterials(updated);
    const sum = updated.reduce((acc, it) => acc + (it.quantity * it.unitCost), 0);
    setCogsInput(sum.toFixed(2));
  };

  const handleUpdateMaterialUnitCost = (id: string, cost: number) => {
    const updated = usedMaterials.map(it => it.id === id ? { ...it, unitCost: Math.max(0, cost) } : it);
    setUsedMaterials(updated);
    const sum = updated.reduce((acc, it) => acc + (it.quantity * it.unitCost), 0);
    setCogsInput(sum.toFixed(2));
  };

  const handleRemoveMaterialItem = (id: string) => {
    const updated = usedMaterials.filter(it => it.id !== id);
    setUsedMaterials(updated);
    const sum = updated.reduce((acc, it) => acc + (it.quantity * it.unitCost), 0);
    setCogsInput(sum.toFixed(2));
  };

  const handleResetCogsToMaterials = () => {
    const sum = usedMaterials.reduce((acc, it) => acc + (it.quantity * it.unitCost), 0);
    setCogsInput(sum.toFixed(2));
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
  const effectiveCogs = cogsInput.trim() !== '' ? (parseFloat(cogsInput) || 0) : totalMaterialsUsedCost;
  const effectiveProfit = effectivePrice - effectiveCogs;
  const effectiveMargin = calculateMarginPercent(effectivePrice, effectiveCogs);
  const min70Price = calculate70PercentMarginPrice(effectiveCogs);
  const isHealthyMargin = effectiveMargin >= 70.0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMaterial && stock && parseInt(stock) > 0) {
      // Calculate what to deduct from usedMaterials
      const itemsToDeduct = usedMaterials
        .filter(it => it.materialId && it.quantity > 0)
        .map(it => ({
          name: it.name,
          id: it.materialId!,
          qty: it.quantity * parseInt(stock)
        }));
      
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

    // Determine if premium yarn or materials are used
    const yarnPremium = y ? getMaterialBrandPremium(y) : 0;
    const hasPremiumMaterials = isSelectedYarnPremium && yarnPremium > 0;
    
    if (editingMaterial) {
      updateMaterial(editingMaterial.id, {
        name: finalName,
        category: 'Ready-Made Bags',
        stock: parseInt(stock) || 0,
        unitCost: finalCogs,
        retailSurcharge: finalPrice,
        premiumSurcharge: hasPremiumMaterials ? yarnPremium : 0,
        brandPremium: hasPremiumMaterials ? yarnPremium : 0,
        description: generatedDescription,
        imageUrl: finalImageUrl,
        galleryImages: galleryUrls,
        retailType: retailType,
        usedMaterials: usedMaterials,
      });
      onSaveSuccess(finalName);
    } else {
      addMaterial({
        name: finalName,
        category: 'Ready-Made Bags',
        unitCost: finalCogs,
        stock: parseInt(stock) || 1,
        unit: retailType === 'bag' ? 'bags' : 'pieces',
        retailSurcharge: finalPrice,
        premiumSurcharge: hasPremiumMaterials ? yarnPremium : 0,
        brandPremium: hasPremiumMaterials ? yarnPremium : 0,
        description: generatedDescription,
        imageUrl: finalImageUrl,
        galleryImages: galleryUrls,
        lowStockThreshold: 0,
        retailType: retailType,
        usedMaterials: usedMaterials,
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
      <div className="bg-white rounded-3xl shadow-xl border border-stone-200 w-full max-w-xl my-auto relative overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Modal Header */}
        <div className="p-6 border-b border-stone-100 flex items-center justify-between shrink-0 bg-stone-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shadow-sm border border-rose-200/50">
              <ShoppingBag size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-serif font-bold text-stone-900">
                  {editingMaterial ? 'Edit Ready-Made Bag' : 'Add Ready-Made Bag'}
                </h2>
                {isSelectedYarnPremium && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-300 shadow-2xs">
                    <Sparkles size={11} className="text-amber-600" />
                    <span>Premium Yarn (+${selectedYarnPremiumAmount.toFixed(2)})</span>
                  </span>
                )}
              </div>
              <p className="text-xs font-medium text-stone-500">
                Accurately account for all materials used, set the retail price, and track estimated net profit.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-stone-400 hover:text-stone-600 hover:bg-stone-100 rounded-full transition-colors cursor-pointer">
            <X size={20} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          <form id="ready-made-form" onSubmit={handleSubmit} className="space-y-5">
            
            {/* Base Bag & Color/Yarn */}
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
                  {yarns.map(y => {
                    const prem = getMaterialBrandPremium(y);
                    return (
                      <option key={y.id} value={y.id}>
                        {y.name} {prem > 0 ? `✨ (+$${prem.toFixed(2)} Premium)` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* Product Type Selector */}
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-2">Product Type</label>
              <div className="grid grid-cols-3 gap-2 bg-stone-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setRetailType('bag')}
                  className={`py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer text-center ${
                    retailType === 'bag'
                      ? 'bg-white text-stone-900 shadow-2xs border border-stone-200/50'
                      : 'text-stone-500 hover:text-stone-800'
                  }`}
                >
                  Ready-Made Bag
                </button>
                <button
                  type="button"
                  onClick={() => setRetailType('strap')}
                  className={`py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer text-center ${
                    retailType === 'strap'
                      ? 'bg-white text-stone-900 shadow-2xs border border-stone-200/50'
                      : 'text-stone-500 hover:text-stone-800'
                  }`}
                >
                  Purse Strap
                </button>
                <button
                  type="button"
                  onClick={() => setRetailType('handle')}
                  className={`py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer text-center ${
                    retailType === 'handle'
                      ? 'bg-white text-stone-900 shadow-2xs border border-stone-200/50'
                      : 'text-stone-500 hover:text-stone-800'
                  }`}
                >
                  Handle
                </button>
              </div>
            </div>

            {/* Listing Title */}
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">Listing Title</label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g. Chelsea - Leopard Print"
                required
                className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-bold text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500"
              />
            </div>

            {/* Actual Materials Used Breakdown (COGS) */}
            <div className="bg-stone-50/80 rounded-2xl border border-stone-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Layers size={14} className="text-purple-600" />
                  <span className="text-xs font-bold text-stone-800 uppercase tracking-wider">
                    Actual Materials Used (COGS Breakdown)
                  </span>
                </div>
                <span className="text-xs font-mono font-bold text-purple-900 bg-purple-100 px-2 py-0.5 rounded-md">
                  Total: ${totalMaterialsUsedCost.toFixed(2)}
                </span>
              </div>
              <p className="text-[11px] text-stone-500">
                All raw materials, yarn skeins, hardware, and liners used to build this ready-made bag.
              </p>

              {/* Materials list */}
              {usedMaterials.length > 0 ? (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {usedMaterials.map((item) => {
                    const lineTotal = (item.quantity || 0) * (item.unitCost || 0);
                    return (
                      <div 
                        key={item.id} 
                        className="bg-white p-2.5 rounded-xl border border-stone-200/80 flex items-center justify-between gap-3 shadow-2xs text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-stone-900 truncate">{item.name}</span>
                            {item.isYarn && (
                              <span className="text-[9px] font-bold bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.2 rounded shrink-0">
                                Yarn
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-stone-400 mt-0.5">
                            ${item.unitCost.toFixed(2)} / {item.unit || 'unit'}
                          </div>
                        </div>

                        {/* Quantity & Unit Cost controls */}
                        <div className="flex items-center gap-2 shrink-0 font-mono">
                          <div className="flex items-center gap-1 bg-stone-50 border border-stone-200 rounded-lg px-2 py-1">
                            <span className="text-[10px] text-stone-400">Qty:</span>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={item.quantity}
                              onChange={(e) => handleUpdateMaterialQty(item.id, parseFloat(e.target.value) || 0)}
                              className="w-10 bg-transparent text-xs font-bold text-stone-900 text-center outline-none"
                            />
                          </div>

                          <div className="w-16 text-right font-bold text-purple-900">
                            ${lineTotal.toFixed(2)}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveMaterialItem(item.id)}
                            className="p-1 text-stone-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                            title="Remove material"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-3 bg-white rounded-xl border border-dashed border-stone-200 text-xs text-stone-400">
                  Select a Base Bag and Yarn above to automatically populate recipe materials.
                </div>
              )}

              {/* Add extra material from inventory */}
              <div className="pt-2 border-t border-stone-200/60 flex flex-col sm:flex-row gap-2">
                <select
                  value={selectedAddMaterialId}
                  onChange={(e) => setSelectedAddMaterialId(e.target.value)}
                  className="flex-1 bg-white border border-stone-200 rounded-xl px-3 py-1.5 text-xs text-stone-800 focus:outline-none focus:ring-1 focus:ring-stone-500 cursor-pointer"
                >
                  <option value="">+ Add Extra Material / Hardware from Inventory...</option>
                  {hardwareAndTrims.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.name} (${(m.unitCost || 0).toFixed(2)}/{m.unit || 'unit'})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleAddMaterialItem(selectedAddMaterialId)}
                  disabled={!selectedAddMaterialId}
                  className={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1 transition-colors ${
                    selectedAddMaterialId 
                      ? 'bg-purple-700 hover:bg-purple-800 text-white cursor-pointer' 
                      : 'bg-stone-200 text-stone-400 cursor-not-allowed'
                  }`}
                >
                  <Plus size={13} />
                  <span>Add Material</span>
                </button>
              </div>
            </div>

            {/* Price & Materials Cost (COGS) */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Sale Price ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={price}
                  onChange={e => setPrice(e.target.value)}
                  placeholder="80.00"
                  required
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-bold text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500 font-mono"
                />
                <p className="text-[10px] text-stone-400 mt-1">
                  Customer retail selling price (materials cost is NOT added to this).
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
                    Materials Cost ($)
                  </label>
                  {totalMaterialsUsedCost > 0 && (
                    <button
                      type="button"
                      onClick={handleResetCogsToMaterials}
                      className="text-[10px] text-purple-700 hover:text-purple-900 font-semibold cursor-pointer underline flex items-center gap-0.5"
                      title="Sync with materials breakdown total"
                    >
                      <RotateCcw size={10} />
                      <span>Sync (${totalMaterialsUsedCost.toFixed(2)})</span>
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={cogsInput}
                  onChange={e => setCogsInput(e.target.value)}
                  placeholder={totalMaterialsUsedCost > 0 ? totalMaterialsUsedCost.toFixed(2) : "0.00"}
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-bold text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500 font-mono"
                />
                <p className="text-[10px] text-stone-400 mt-1">
                  Actual COGS calculated from all materials used.
                </p>
              </div>
            </div>

            {/* Live Financial & Margin Breakdown Card */}
            <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-700 uppercase tracking-wider flex items-center gap-1.5">
                  <TrendingUp size={14} className="text-stone-500" />
                  Profit & Margin Analysis
                </span>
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
                  <span className={`text-sm font-bold font-mono ${effectiveProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {effectiveProfit >= 0 ? `+$${effectiveProfit.toFixed(2)}` : `-$${Math.abs(effectiveProfit).toFixed(2)}`}
                  </span>
                </div>
              </div>

              {effectiveCogs > 0 && !isHealthyMargin && (
                <p className="text-[11px] text-amber-800 pt-2 border-t border-amber-200/60 font-medium">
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
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
                  Authentic Bag Photograph
                </label>
                <button
                  type="button"
                  onClick={() => setIsPhotoPickerOpen(true)}
                  className="text-xs font-bold text-amber-800 hover:text-amber-950 bg-amber-50 hover:bg-amber-100 px-2.5 py-1 rounded-lg border border-amber-200 shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <ImageIcon size={13} className="text-amber-600" />
                  <span>Choose from Photo List</span>
                </button>
              </div>
              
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
                      <span>✓</span> Custom Photo Selected
                    </div>
                    <p className="text-[11px] text-stone-500 mb-2 truncate">
                      {imageUrl.startsWith('data:') ? 'Custom camera/gallery photo attached' : imageUrl}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setIsPhotoPickerOpen(true)}
                        className="px-2.5 py-1 text-xs font-bold text-amber-900 bg-amber-100/70 hover:bg-amber-100 rounded-lg border border-amber-300 transition-colors shadow-2xs cursor-pointer flex items-center gap-1"
                      >
                        <ImageIcon size={12} />
                        <span>Change from List</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        disabled={isUploadingImage}
                        className="px-2.5 py-1 text-xs font-semibold text-stone-700 bg-white hover:bg-stone-100 rounded-lg border border-stone-200 transition-colors shadow-2xs cursor-pointer"
                      >
                        Upload New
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
                        Remove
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
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setIsPhotoPickerOpen(true)}
                        className="px-2.5 py-1.5 text-xs font-bold text-amber-900 bg-amber-100/70 hover:bg-amber-100 rounded-lg border border-amber-300 transition-colors shadow-2xs cursor-pointer flex items-center gap-1"
                      >
                        <ImageIcon size={12} />
                        <span>Choose from List / Angles</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        disabled={isUploadingImage}
                        className="px-2.5 py-1.5 text-xs font-semibold text-stone-800 bg-white hover:bg-stone-100 rounded-lg border border-stone-200 transition-colors shadow-2xs cursor-pointer flex items-center gap-1"
                      >
                        <Camera size={12} />
                        <span>Upload File</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div 
                    onClick={() => setIsPhotoPickerOpen(true)}
                    className="border-2 border-dashed border-amber-300 hover:border-amber-400 bg-amber-50/40 hover:bg-amber-50/80 rounded-2xl p-4 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-1.5 group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 shadow-2xs border border-amber-200 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <ImageIcon size={18} />
                    </div>
                    <span className="text-xs font-bold text-amber-950">Choose from Photo List</span>
                    <p className="text-[10px] text-amber-800/80">Select from studio catalog, colorways &amp; angles</p>
                  </div>

                  <div 
                    onClick={() => imageInputRef.current?.click()}
                    className="border-2 border-dashed border-stone-300 hover:border-stone-400 bg-stone-50/70 hover:bg-stone-50 rounded-2xl p-4 text-center cursor-pointer transition-colors flex flex-col items-center justify-center gap-1.5"
                  >
                    <div className="w-10 h-10 rounded-xl bg-white shadow-2xs border border-stone-200 flex items-center justify-center text-stone-600">
                      {isUploadingImage ? (
                        <div className="w-5 h-5 border-2 border-stone-400 border-t-stone-800 rounded-full animate-spin" />
                      ) : (
                        <Upload size={18} />
                      )}
                    </div>
                    <span className="text-xs font-bold text-stone-800">Upload New Photo</span>
                    <p className="text-[10px] text-stone-400">Capture with camera or pick from gallery</p>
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

              {/* Gallery Images */}
              <div className="flex flex-col gap-2 border-t border-stone-100 pt-4 mt-4">
                <label className="text-xs font-bold text-stone-700 flex items-center gap-1.5">
                  <Layers size={14} className="text-stone-400" />
                  Additional Gallery Photos (Angles)
                </label>
                
                <div className="flex flex-wrap gap-2">
                  {galleryUrls.map((url, idx) => (
                    <div key={idx} className="relative w-16 h-16 rounded-lg border border-stone-200 overflow-hidden group bg-white">
                      <img src={cleanImageUrl(url)} className="w-full h-full object-cover" />
                      <button 
                        type="button" 
                        onClick={() => setGalleryUrls(prev => prev.filter((_, i) => i !== idx))} 
                        className="absolute inset-0 bg-black/50 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        title="Remove photo"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Paste additional Cloudinary / image URL here and press Enter"
                    className="flex-1 bg-stone-50 border border-stone-200 rounded-lg px-3 py-1.5 text-xs focus:border-amber-400 outline-none"
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const val = e.currentTarget.value.trim();
                        if (val) {
                          setGalleryUrls(prev => [...prev, val]);
                          e.currentTarget.value = '';
                        }
                      }
                    }}
                  />
                </div>
                <p className="text-[10px] text-stone-500 leading-tight">
                  You can add multiple photos of different angles here. They will be displayed in the customer portal gallery.
                </p>
              </div>

            </div>

          </form>

          {/* Deduct Materials Dialog */}
          {showDeductPrompt && (
            <div className="absolute inset-0 z-50 bg-white/90 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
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

        {/* Modal Footer */}
        <div className="p-6 border-t border-stone-100 bg-stone-50/50 shrink-0 flex items-center justify-between gap-3">
          <div className="text-xs text-stone-500 font-mono">
            Est. Profit: <span className={`font-bold ${effectiveProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
              {effectiveProfit >= 0 ? `+$${effectiveProfit.toFixed(2)}` : `-$${Math.abs(effectiveProfit).toFixed(2)}`}
            </span>
          </div>
          <div className="flex items-center gap-3">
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

      {/* Studio Bag Photo Picker Modal */}
      <BagPhotoPickerModal
        isOpen={isPhotoPickerOpen}
        onClose={() => setIsPhotoPickerOpen(false)}
        currentPhotoUrl={imageUrl || autoResolvedPhoto.imageUrl || ''}
        targetBagName={name.trim() || selectedRecipe?.name || 'Ready-Made Bag'}
        targetColorway={selectedYarn?.color || ''}
        targetCategory={retailType === 'bag' ? 'Bags' : retailType === 'strap' ? 'Straps' : 'Handles'}
        materials={materials}
        recipes={recipes}
        onSelectPhoto={(url, photoInfo) => {
          setImageUrl(url);
          if (editingMaterial && url) {
            saveReadyMadeBagPhoto(editingMaterial.id, name.trim(), url);
          }
        }}
      />
    </div>
  );
}
