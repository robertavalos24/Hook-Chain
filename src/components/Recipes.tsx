import React, { useState, useMemo, useRef } from 'react';
import { useAppContext, findMaterial } from '../store';
import { 
  Plus, 
  Pencil, 
  Trash2, 
  Layers, 
  Check, 
  Lock, 
  Unlock, 
  X, 
  Eye, 
  EyeOff, 
  Filter, 
  Image as ImageIcon, 
  Upload, 
  AlertTriangle,
  Copy,
  Search,
  BookOpen,
  ArrowLeft
} from 'lucide-react';
import { Recipe, RecipeMaterial, Material } from '../types';
import { compressAndReadImage } from '../utils/imageUtils';
import { calculate70PercentMarginPrice } from '../utils/pricing';
import { cleanImageUrl, handleImageErrorFallback } from '../utils/bagPhotoRegistry';
import { BagPatternManager } from './BagPatternManager';
import { BagPhotoPickerModal } from './BagPhotoPickerModal';

// Category sort priority helper: Hardware (1) -> Accessories (2) -> Fabric (3) -> Yarn (4) -> Others (5)
export function getMaterialCategoryPriority(cat: string = ''): number {
  const c = cat.trim().toLowerCase();
  if (c.includes('hardware')) return 1;
  if (c.includes('accessor')) return 2;
  if (c.includes('fabric') || c.includes('lining')) return 3;
  if (c.includes('yarn') || c.includes('skein')) return 4;
  return 5;
}

export function getCategoryDisplayName(cat: string = ''): string {
  const c = cat.trim().toLowerCase();
  if (c.includes('hardware')) return 'Hardware';
  if (c.includes('accessor')) return 'Accessories';
  if (c.includes('fabric') || c.includes('lining')) return 'Fabric';
  if (c.includes('yarn') || c.includes('skein')) return 'Yarn';
  return cat || 'Other Materials';
}

export function getMaterialCategoryIcon(cat: string = ''): string {
  const c = cat.trim().toLowerCase();
  if (c.includes('hardware')) return '🔩';
  if (c.includes('accessor')) return '✨';
  if (c.includes('fabric') || c.includes('lining')) return '🧵';
  if (c.includes('yarn') || c.includes('skein')) return '🧶';
  return '📦';
}

export function Recipes() {
  const { 
    materials, 
    recipes, 
    addRecipe, 
    updateRecipe, 
    deleteRecipe, 
    toggleHideRecipe,
    bagPatterns,
    addBagPattern,
    updateBagPattern,
    deleteBagPattern,
    resetDefaultPatterns
  } = useAppContext();
  
  const [activeSubsection, setActiveSubsection] = useState<'recipes' | 'patterns'>('recipes');
  const [selectedPatternBase, setSelectedPatternBase] = useState<'Chelsea' | 'Sam Clutch' | null>(null);
  
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [selectedFamilyView, setSelectedFamilyView] = useState<string | null>(null);
  const [syncToFamily, setSyncToFamily] = useState(false);


  const [name, setName] = useState('');
  const [retailPrice, setRetailPrice] = useState('');
  const [notes, setNotes] = useState('');
  const [yarnLengthYards, setYarnLengthYards] = useState('');
  const [isHidden, setIsHidden] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [filterMode, setFilterMode] = useState<'active' | 'all' | 'hidden'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [recipeMaterials, setRecipeMaterials] = useState<{ materialId: string; quantity: string }[]>([
    { materialId: '', quantity: '1.5' }
  ]);

  // Image State
  const [imageUrl, setImageUrl] = useState('');
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [isPhotoPickerOpen, setIsPhotoPickerOpen] = useState(false);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);
  const [recipeToDelete, setRecipeToDelete] = useState<Recipe | null>(null);

  // File input ref
  const coverFileInputRef = useRef<HTMLInputElement>(null);

  // Live calculations for current recipe being edited
  const liveYarnStats = useMemo(() => {
    let totalLength = 0;
    let hasYarn = false;
    recipeMaterials.forEach(rm => {
      if (!rm.materialId) return;
      const mat = materials.find(m => m.id === rm.materialId);
      if (mat && (mat.category === 'Yarn' || mat.unit === 'skeins')) {
        hasYarn = true;
        const qty = parseFloat(rm.quantity) || 0;
        if (mat.lengthMeters) {
          totalLength += qty * mat.lengthMeters;
        }
      }
    });
    return { hasYarn, totalLength };
  }, [recipeMaterials, materials]);

  // Craftable materials only (Ready-Made Bags are finished bags, not blueprint raw materials)
  // Ordered: Hardware (1) -> Accessories (2) -> Fabric (3) -> Yarn (4) -> Alphabetical within category
  const craftableMaterials = useMemo(() => {
    return materials
      .filter(m => m.category !== 'Ready-Made Bags' && m.category !== 'Ready-Made' && m.unit !== 'bags')
      .sort((a, b) => {
        const priorityA = getMaterialCategoryPriority(a.category);
        const priorityB = getMaterialCategoryPriority(b.category);
        if (priorityA !== priorityB) {
          return priorityA - priorityB;
        }
        return (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' });
      });
  }, [materials]);

  // Grouped craftable materials for dropdown: Hardware -> Accessories -> Fabric -> Yarn
  const groupedCraftableMaterials = useMemo(() => {
    const groups: { name: string; priority: number; items: Material[] }[] = [
      { name: 'Hardware', priority: 1, items: [] },
      { name: 'Accessories', priority: 2, items: [] },
      { name: 'Fabric', priority: 3, items: [] },
      { name: 'Yarn', priority: 4, items: [] },
      { name: 'Other Materials', priority: 5, items: [] }
    ];

    craftableMaterials.forEach(m => {
      const p = getMaterialCategoryPriority(m.category);
      const target = groups.find(g => g.priority === p) || groups[4];
      target.items.push(m);
    });

    return groups.filter(g => g.items.length > 0);
  }, [craftableMaterials]);

  // Group yarn materials for fallback calculations - Sorted Alphabetically A-Z
  const yarnMaterials = useMemo(() => {
    return craftableMaterials
      .filter(m => m.category === 'Yarn' || m.unit === 'skeins' || m.name.toLowerCase().includes('yarn') || m.name.toLowerCase().includes('mooaske') || m.name.toLowerCase().includes('moosake'))
      .sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }));
  }, [craftableMaterials]);

  // Filtered recipes counts
  const activeCount = useMemo(() => recipes.filter(r => !r.isHidden).length, [recipes]);
  const hiddenCount = useMemo(() => recipes.filter(r => Boolean(r.isHidden)).length, [recipes]);

  const getFamilyName = (recipeName: string) => {
    if (!recipeName) return 'Other';
    const n = recipeName.toLowerCase();
    if (n.includes('chelsea')) return 'Chelsea';
    if (n.includes('sam') || n.includes('clutch')) return 'Sam Clutch';
    return recipeName.split(/(w\/|with)/i)[0].trim();
  };


  const displayedRecipes = useMemo(() => {
    let list = recipes;
    if (filterMode === 'active') {
      list = recipes.filter(r => !r.isHidden);
    } else if (filterMode === 'hidden') {
      list = recipes.filter(r => Boolean(r.isHidden));
    }
    
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(r => (r.name || '').toLowerCase().includes(q) || (r.notes || '').toLowerCase().includes(q));
    }

    return [...list].sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }));
  }, [recipes, filterMode, searchQuery]);
  const families = useMemo(() => {
    const map = new Map<string, Recipe[]>();
    displayedRecipes.forEach(r => {
      const base = getFamilyName(r.name);
      if (!map.has(base)) map.set(base, []);
      map.get(base)!.push(r);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [displayedRecipes]);


  // Handle Cover Image Upload
  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressedDataUrl = await compressAndReadImage(file);
      setImageUrl(compressedDataUrl);
    } catch (err) {
      console.error('Error compressing image:', err);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const parsedPrice = parseFloat(retailPrice);
    const validRetailPrice = isNaN(parsedPrice) ? 0 : Math.max(0, parsedPrice);

    const validMaterials: RecipeMaterial[] = recipeMaterials
      .map(rm => {
        let matId = rm.materialId.trim();
        if (!matId) {
          matId = craftableMaterials[0]?.id || '';
        }
        const parsedQty = parseFloat(rm.quantity);
        const qty = isNaN(parsedQty) || parsedQty <= 0 ? 1 : parsedQty;
        return {
          materialId: matId,
          quantity: qty
        };
      })
      .filter(rm => rm.materialId);

    // Consolidate duplicate materials
    const consolidatedMap = new Map<string, RecipeMaterial>();
    validMaterials.forEach(vm => {
      const key = vm.materialId;
      if (consolidatedMap.has(key)) {
        const existing = consolidatedMap.get(key)!;
        existing.quantity = Math.round((existing.quantity + vm.quantity) * 100) / 100;
      } else {
        consolidatedMap.set(key, { ...vm });
      }
    });

    const finalMaterials = consolidatedMap.size > 0 
      ? Array.from(consolidatedMap.values())
      : (craftableMaterials[0]?.id ? [{ materialId: craftableMaterials[0].id, quantity: 1.5 }] : []);

    const finalImageUrl = cleanImageUrl(imageUrl) || undefined;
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
  };

  const handleDuplicate = (recipe: Recipe) => {
    setEditingId(null);
    setName(recipe.name + ' (Copy)');
    setImageUrl(recipe.imageUrl || '');
    setGalleryImages(recipe.galleryImages || []);
    const cleanRecipeMats = (recipe.materials && recipe.materials.length > 0)
      ? recipe.materials
          .filter(m => {
            const mat = findMaterial(materials, m.materialId);
            return !mat || (mat.category !== 'Ready-Made Bags' && mat.unit !== 'bags');
          })
          .map(m => ({
            materialId: m.materialId,
            quantity: String(m.quantity || 1)
          }))
      : [{ materialId: craftableMaterials[0]?.id || '', quantity: '1.5' }];

    setRecipeMaterials(cleanRecipeMats.length > 0 ? cleanRecipeMats : [{ materialId: craftableMaterials[0]?.id || '', quantity: '1.5' }]);
    setRetailPrice(recipe.retailPrice !== undefined && recipe.retailPrice !== null ? String(recipe.retailPrice) : '0');
    setNotes(recipe.notes || '');
    setYarnLengthYards(recipe.yarnLengthYards?.toString() || '');
    setIsHidden(Boolean(recipe.isHidden));
    setIsLocked(false);
    setIsAdding(true);
  };

  const handleEdit = (recipe: Recipe) => {
    setName(recipe.name || '');
    setRetailPrice(
      recipe.retailPrice !== undefined && recipe.retailPrice !== null
        ? String(recipe.retailPrice)
        : '0'
    );
    setNotes(recipe.notes || '');
    setIsHidden(Boolean(recipe.isHidden));
    setIsLocked(Boolean(recipe.isLocked));
    setImageUrl(recipe.imageUrl || '');
    setGalleryImages(recipe.galleryImages || []);

    const matList = Array.isArray(recipe.materials) 
      ? recipe.materials.filter(m => {
          const mat = findMaterial(materials, m.materialId);
          return !mat || (mat.category !== 'Ready-Made Bags' && mat.unit !== 'bags');
        })
      : [];

    if (matList.length > 0) {
      setRecipeMaterials(
        matList.map(m => {
          const mat = findMaterial(materials, m.materialId);
          return {
            materialId: mat?.id || m.materialId || craftableMaterials[0]?.id || '',
            quantity: m.quantity !== undefined && m.quantity !== null ? String(m.quantity) : '1'
          };
        })
      );
    } else {
      setRecipeMaterials([
        { materialId: craftableMaterials[0]?.id || '', quantity: '1.5' }
      ]);
    }
    
    setEditingId(recipe.id);
    setIsAdding(true);
  };

  const resetForm = () => {
    setName('');
    setRetailPrice('');
    setNotes('');
    setYarnLengthYards('');
    setIsHidden(false);
    setIsLocked(false);
    setImageUrl('');
    setGalleryImages([]);
    setRecipeMaterials([
      { materialId: craftableMaterials[0]?.id || '', quantity: '1.5' }
    ]);
    setIsAdding(false);
    setEditingId(null);
  };

  const calculateCogs = (materialsList: { materialId: string, quantity: number, roleName?: string }[]) => {
    if (!Array.isArray(materialsList)) return 0;
    return materialsList.reduce((sum, rm) => {
      const material = findMaterial(materials, rm.materialId);
      const isYarn = material ? (material.category === 'Yarn' || material.unit === 'skeins') : (rm.roleName?.toLowerCase().includes('yarn') ?? true);
      const qty = typeof rm.quantity === 'number' ? rm.quantity : (parseFloat(String(rm.quantity)) || 0);
      const unitCost = material?.unitCost !== undefined 
        ? material.unitCost 
        : (yarnMaterials[0]?.unitCost || 0);
      return sum + unitCost * qty;
    }, 0);
  };

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl md:text-3xl font-serif text-stone-900 font-bold">Bag Product Recipes &amp; Patterns</h2>
          <p className="text-stone-500 text-sm mt-1">
            Handcrafted bag patterns, step-by-step instructions, bill of materials, and target pricing.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          {activeSubsection === 'recipes' && (
            <button 
              onClick={() => {
                if (isAdding) {
                  resetForm();
                } else {
                  setIsAdding(true);
                }
              }}
              className="inline-flex items-center justify-center gap-2 bg-stone-900 text-white px-5 py-2.5 rounded-lg font-medium text-sm hover:bg-stone-800 transition-colors shadow-sm cursor-pointer"
            >
              {isAdding ? 'Cancel' : <><Plus size={18} /> New Bag Recipe</>}
            </button>
          )}
        </div>
      </div>

      {/* Subsection Navigation Pills */}
      <div className="flex items-center gap-2 mb-6 bg-stone-100/90 p-1.5 rounded-2xl w-fit border border-stone-200 shadow-2xs flex-wrap">
        <button
          type="button"
          onClick={() => setActiveSubsection('recipes')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            activeSubsection === 'recipes'
              ? 'bg-white text-stone-900 shadow-xs border border-stone-200'
              : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/50'
          }`}
        >
          <Layers size={15} />
          <span>Product Recipes &amp; Pricing</span>
          <span className="px-2 py-0.5 rounded-full text-[11px] bg-stone-100 text-stone-700 font-bold border border-stone-200">
            {recipes.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveSubsection('patterns');
            setSelectedPatternBase(null);
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            activeSubsection === 'patterns'
              ? 'bg-stone-900 text-white shadow-xs'
              : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/50'
          }`}
        >
          <BookOpen size={15} />
          <span>Bag Patterns &amp; Instructions</span>
          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
            activeSubsection === 'patterns' ? 'bg-stone-800 text-amber-300' : 'bg-amber-100 text-amber-800'
          }`}>
            Base Patterns ({bagPatterns?.length || 2})
          </span>
        </button>
      </div>

      {/* RENDER PATTERN MANAGER SUBSECTION */}
      {activeSubsection === 'patterns' ? (
        <div className="animate-fadeIn">
          <BagPatternManager 
            patterns={bagPatterns}
            initialSelectedBase={selectedPatternBase}
            onUpdatePattern={updateBagPattern}
            onAddPattern={addBagPattern}
            onDeletePattern={deleteBagPattern}
            onResetDefaults={resetDefaultPatterns}
          />
        </div>
      ) : (
        <>
          {/* Success Notification */}
          {saveSuccessMessage && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 mb-6 flex items-center gap-3 text-emerald-900 text-sm font-medium animate-fadeIn">
              <Check className="text-emerald-600 flex-shrink-0" size={20} />
              <span>{saveSuccessMessage}</span>
            </div>
          )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-6 bg-white p-3 rounded-xl border border-stone-200 shadow-2xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider px-2 flex items-center gap-1">
            <Filter size={13} /> Filter:
          </span>
          <button
            onClick={() => setFilterMode('active')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              filterMode === 'active'
                ? 'bg-stone-900 text-white shadow-xs'
                : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
            }`}
          >
            Active ({activeCount})
          </button>
          <button
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              filterMode === 'all'
                ? 'bg-stone-900 text-white shadow-xs'
                : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
            }`}
          >
            All ({recipes.length})
          </button>
          <button
            onClick={() => setFilterMode('hidden')}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              filterMode === 'hidden'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-stone-600 hover:text-amber-700 hover:bg-amber-50'
            }`}
          >
            <EyeOff size={13} />
            <span>Hidden ({hiddenCount})</span>
          </button>
        </div>

        {/* Search input */}
        <div className="relative min-w-[200px]">
          <Search size={14} className="absolute left-3 top-2.5 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search recipes..."
            className="w-full pl-8 pr-3 py-1.5 border border-stone-200 rounded-lg text-xs focus:ring-1 focus:ring-stone-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Add / Edit Recipe Modal */}
      {isAdding && (
        <div 
          className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          onClick={() => { if (!isLocked) setIsAdding(false); setEditingId(null); }}
        >
          <div 
            className="bg-white w-full max-w-2xl rounded-xl shadow-xl border border-stone-200 my-auto max-h-[90vh] flex flex-col overflow-hidden animate-scaleIn"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-5 border-b border-stone-200 flex items-center justify-between bg-stone-50/70">
              <div>
                <h3 className="text-lg font-serif text-stone-900 font-bold">
                  {editingId ? '✏️ Edit Bag Recipe' : '✨ Create Bag Blueprint'}
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">Specify required materials and base retail pricing</p>
              </div>
              <button
                type="button"
                onClick={resetForm}
                className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer"
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 sm:p-6 overflow-y-auto flex-1">
              <form id="recipe-modal-form" onSubmit={handleSubmit}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Recipe Name</label>
                    <input 
                      type="text" 
                      value={name} 
                      onChange={e => setName(e.target.value)} 
                      required 
                      className="w-full border-stone-300 rounded-lg shadow-2xs focus:border-stone-500 focus:ring-stone-500 px-3 py-2 border text-xs" 
                      placeholder="e.g. Chelsea Mini Shoulder Bag" 
                      disabled={isLocked}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Base Retail Price ($)</label>
                    <div className="relative">
                      <span className="absolute left-3 top-2 text-stone-400 text-xs">$</span>
                      <input 
                        type="number" 
                        step="0.01" 
                        min="0"
                        value={retailPrice} 
                        onChange={e => setRetailPrice(e.target.value)} 
                        required 
                        className="w-full pl-7 pr-3 py-2 border-stone-300 rounded-lg shadow-2xs focus:border-stone-500 focus:ring-stone-500 border text-xs font-semibold text-stone-900" 
                        placeholder="65.00" 
                        disabled={isLocked}
                      />
                    </div>
                  </div>
                </div>

                {/* Photo Upload / URL */}
                <div className="mb-5 p-3.5 bg-stone-50 rounded-xl border border-stone-200">
                  <label className="block text-xs font-semibold text-stone-700 mb-2">Cover Photo</label>
                  <div className="flex items-center gap-3">
                    {imageUrl ? (
                      <div className="relative w-16 h-16 rounded-lg overflow-hidden border border-stone-300 flex-shrink-0">
                        <img src={imageUrl || undefined} alt="Preview" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setImageUrl('')}
                          className="absolute top-1 right-1 bg-stone-900/80 text-white rounded-full p-0.5 hover:bg-red-600 transition-colors"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ) : (
                      <div className="w-16 h-16 rounded-lg border border-dashed border-stone-300 bg-white flex items-center justify-center text-stone-400 flex-shrink-0">
                        <ImageIcon size={20} />
                      </div>
                    )}
                    <div className="flex-1 space-y-2">
                      <input 
                        type="text" 
                        value={imageUrl} 
                        onChange={e => setImageUrl(e.target.value)}
                        placeholder="Image URL or upload a file..."
                        className="w-full border-stone-300 rounded-lg px-3 py-1.5 border text-xs bg-white"
                      />
                      <input 
                        type="file" 
                        ref={coverFileInputRef} 
                        onChange={handleCoverUpload} 
                        accept="image/*" 
                        className="hidden" 
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setIsPhotoPickerOpen(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg text-xs font-bold text-amber-900 transition-colors cursor-pointer shadow-2xs"
                        >
                          <ImageIcon size={12} className="text-amber-700" /> Choose from Photo List
                        </button>
                        <button
                          type="button"
                          onClick={() => coverFileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-stone-300 rounded-lg text-xs font-medium text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer shadow-2xs"
                        >
                          <Upload size={12} /> Upload Photo
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Gallery Images Textarea */}
                  <div className="pt-4 border-t border-stone-200 mt-4 mb-2">
                    <label className="block text-xs font-semibold text-stone-700 mb-2">Authentic Photo Gallery (Optional)</label>
                    <p className="text-[10px] text-stone-500 mb-2 leading-relaxed">
                      Add a list of photo URLs to show actual customer photos or specific examples of this exact base model in a gallery when a customer is commissioning a bag. Paste one URL per line. Works with Imgur, Cloudinary, etc.
                    </p>
                    <textarea 
                      value={galleryImages.join('\n')} 
                      onChange={e => setGalleryImages(e.target.value.split('\n'))}
                      placeholder="https://imgur.com/photo1.jpg&#10;https://imgur.com/photo2.png"
                      className="w-full border-stone-300 rounded-lg px-3 py-2 border text-xs bg-white min-h-[80px]"
                    />
                  </div>
                </div>

                {/* Material Requirements */}
                <div className="mb-5">
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-semibold text-stone-700">
                      Required Blueprint Materials ({recipeMaterials.length})
                    </label>
                    <span className="text-[11px] text-stone-500">
                      Choose required materials from inventory
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {recipeMaterials.map((rm, idx) => {
                      const selectedMat = materials.find(m => m.id === rm.materialId);
                      
                      return (
                        <div key={idx} className="flex flex-col sm:flex-row gap-2.5 p-2.5 bg-stone-50 rounded-lg border border-stone-200 items-start sm:items-center">
                          <div className="flex-1 w-full">
                            <select
                              value={rm.materialId}
                              onChange={e => {
                                const newRms = [...recipeMaterials];
                                newRms[idx].materialId = e.target.value;
                                setRecipeMaterials(newRms);
                              }}
                              className="w-full text-xs font-medium border-stone-300 rounded-md shadow-2xs border px-2.5 py-1.5 bg-white cursor-pointer"
                              required
                              disabled={isLocked}
                            >
                              <option value="">Select material from inventory...</option>
                              {groupedCraftableMaterials.map(group => (
                                <optgroup key={group.name} label={`── ${group.name} (${group.items.length}) ──`}>
                                  {group.items.map(m => (
                                    <option key={m.id} value={m.id}>
                                      {m.name} (${((typeof m.unitCost === 'number' ? m.unitCost : parseFloat(String(m.unitCost)) || 0)).toFixed(2)} / {m.unit})
                                    </option>
                                  ))}
                                </optgroup>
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
                              className="w-20 text-xs font-semibold border-stone-300 rounded-md shadow-2xs px-2 py-1.5 border bg-white text-right"
                              placeholder="Qty"
                              required
                              disabled={isLocked}
                            />
                            <span className="text-xs text-stone-500 font-medium min-w-[44px]">
                              {selectedMat?.unit || 'units'}
                            </span>
                          </div>
                          
                          <button 
                            type="button" 
                            onClick={() => {
                              if (recipeMaterials.length > 1) {
                                setRecipeMaterials(recipeMaterials.filter((_, i) => i !== idx));
                              } else {
                                setRecipeMaterials([{ materialId: craftableMaterials[0]?.id || '', quantity: '1.0' }]);
                              }
                            }}
                            className="p-1.5 text-stone-400 hover:text-stone-700 transition-colors self-end sm:self-auto cursor-pointer"
                            title="Remove material"
                            disabled={isLocked}
                          >
                            <X size={15} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  
                  <div className="mt-2.5">
                    <button 
                      type="button" 
                      onClick={() => {
                        const used = new Set(recipeMaterials.map(r => r.materialId));
                        const nextMat = craftableMaterials.find(m => !used.has(m.id)) || craftableMaterials[0];
                        setRecipeMaterials([
                          ...recipeMaterials, 
                          { materialId: nextMat?.id || '', quantity: '1.0' }
                        ]);
                      }}
                      className="inline-flex items-center text-xs font-medium bg-stone-100 text-stone-800 hover:bg-stone-200 px-3 py-1.5 rounded-lg border border-stone-300 transition-colors cursor-pointer"
                      disabled={isLocked}
                    >
                      <Plus size={13} className="mr-1.5" /> Add Material
                    </button>
                  </div>

                  {liveYarnStats.hasYarn && liveYarnStats.totalLength > 0 && (
                    <div className="mt-3 p-3 rounded-xl border border-purple-100 bg-purple-50/50 flex flex-col gap-1 text-xs">
                      <div className="font-semibold text-purple-900 flex items-center gap-1.5">
                        <span>🧶 Live Yarn Estimate:</span>
                        <span className="font-bold text-purple-700 bg-purple-100/60 px-1.5 py-0.5 rounded">
                          {liveYarnStats.totalLength.toLocaleString(undefined, {maximumFractionDigits: 4})}m (&asymp; {Math.round(liveYarnStats.totalLength * 1.09361)} yards)
                        </span>
                      </div>
                      {name.toLowerCase().includes('clutch') && (liveYarnStats.totalLength * 1.09361) < 125 && (
                        <div className="text-[11px] text-amber-900 font-bold flex items-center gap-1.5 bg-amber-50 border border-amber-200 p-2 rounded-lg mt-1.5">
                          <AlertTriangle size={13} className="text-amber-600 shrink-0" />
                          <span>Warning: Under 125 yards ({Math.round(liveYarnStats.totalLength * 1.09361)}/125 yards). A clutch bag requires at least 125 yards!</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Total Yarn Yardage (Optional)</label>
                    <input 
                      type="number"
                      step="any"
                      min="0"
                      value={yarnLengthYards}
                      onChange={e => setYarnLengthYards(e.target.value)}
                      className="w-full border-stone-300 rounded-lg shadow-2xs focus:border-stone-500 focus:ring-stone-500 px-3 py-2 border text-xs"
                      placeholder="e.g. 150"
                      disabled={isLocked}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">Notes / Instructions (Optional)</label>
                  <textarea 
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    rows={2}
                    className="w-full border-stone-300 rounded-lg shadow-2xs focus:border-stone-500 focus:ring-stone-500 px-3 py-2 border text-xs"
                    placeholder="e.g. Uses 6mm crochet hook, finished bag size 8x10 inches"
                    disabled={isLocked}
                  />
                  </div>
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
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-red-600 hover:text-red-700 hover:bg-red-50 border border-red-200 transition-colors cursor-pointer"
                    >
                      <Trash2 size={13} />
                      <span>Delete Recipe</span>
                    </button>
                  ) : (
                    <div />
                  )}
                  <div className="flex items-center gap-2.5">
                    <button 
                      type="button" 
                      onClick={resetForm}
                      className="px-4 py-2 rounded-lg text-xs font-medium text-stone-600 hover:bg-stone-100 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button 
                      type="submit" 
                      className="bg-stone-900 text-white px-5 py-2 rounded-lg font-semibold text-xs hover:bg-stone-800 transition-colors shadow-sm cursor-pointer"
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

      {/* Recipes Catalog Grid */}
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
            {displayedRecipes.filter(r => getFamilyName(r.name) === selectedFamilyView).map(recipe => {
          const retailPriceVal = typeof recipe.retailPrice === 'number' ? recipe.retailPrice : (parseFloat(String(recipe.retailPrice)) || 0);
          const cogs = calculateCogs(recipe.materials || []);
          const profit = retailPriceVal - cogs;
          const margin = retailPriceVal > 0 ? (profit / retailPriceVal) * 100 : 0;
          
          // Total yarn skeins count
          const yarnComponents = (recipe.materials || []).filter(rm => {
            const mat = findMaterial(materials, rm.materialId);
            return mat ? (mat.category === 'Yarn' || mat.unit === 'skeins') : (rm.roleName?.toLowerCase().includes('yarn') ?? true);
          });
          const totalYarnQty = yarnComponents.reduce((sum, rm) => sum + (parseFloat(String(rm.quantity)) || 0), 0);

          const totalYarnLengthMeters = yarnComponents.reduce((sum, rm) => {
            const mat = findMaterial(materials, rm.materialId);
            return sum + (parseFloat(String(rm.quantity)) || 0) * (mat?.lengthMeters || 0);
          }, 0);
          const isClutchRecipe = (recipe.name || '').toLowerCase().includes('clutch');
          const clutchWarning = isClutchRecipe && totalYarnLengthMeters > 0 && (totalYarnLengthMeters * 1.09361) < 125;

          // Sort blueprint materials by category priority: Hardware -> Accessories -> Fabric -> Yarn
          const sortedMaterials = (recipe.materials || []).slice().sort((a, b) => {
            const matA = findMaterial(materials, a.materialId);
            const matB = findMaterial(materials, b.materialId);
            const catA = matA?.category || (a.roleName?.toLowerCase().includes('yarn') ? 'Yarn' : '');
            const catB = matB?.category || (b.roleName?.toLowerCase().includes('yarn') ? 'Yarn' : '');
            const priorityA = getMaterialCategoryPriority(catA);
            const priorityB = getMaterialCategoryPriority(catB);
            if (priorityA !== priorityB) {
              return priorityA - priorityB;
            }
            const nameA = matA?.name || '';
            const nameB = matB?.name || '';
            return nameA.localeCompare(nameB, undefined, { sensitivity: 'base' });
          });

          return (
            <div 
              key={recipe.id} 
              className={`rounded-2xl border overflow-hidden shadow-xs flex flex-col transition-all bg-white min-w-0 ${
                recipe.isHidden
                  ? 'border-stone-300 opacity-80 bg-stone-50/70'
                  : 'border-stone-200 hover:shadow-md'
              }`}
            >
              {/* Card Photo Showcase */}
              <div className="h-48 sm:h-52 bg-stone-50 relative overflow-hidden group border-b border-stone-100">
                {cleanImageUrl(recipe.imageUrl) ? (
                  <img 
                    src={cleanImageUrl(recipe.imageUrl) || undefined} 
                    alt={recipe.name} 
                    className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                    referrerPolicy="no-referrer"
                    onError={handleImageErrorFallback}
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-stone-400 p-4 text-center">
                    <ImageIcon size={32} className="mb-1.5 opacity-40" />
                    <span className="text-xs font-medium">No cover photo</span>
                    <button
                      onClick={() => handleEdit(recipe)}
                      className="mt-2 text-[11px] text-stone-700 bg-stone-100 hover:bg-stone-200 font-semibold px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                    >
                      + Add Photo
                    </button>
                  </div>
                )}

                {/* Badges Over Image */}
                <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 z-10">
                  {recipe.isHidden && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-600 text-white shadow-2xs">
                      <EyeOff size={10} /> Hidden
                    </span>
                  )}
                </div>

                {/* Top Right Action Buttons */}
                <div className="absolute top-3 right-3 flex items-center gap-1 z-10 bg-white/85 backdrop-blur-xs p-1 rounded-xl shadow-xs border border-stone-200/50">
                  <button 
                    onClick={() => toggleHideRecipe(recipe.id)}
                    className="p-1.5 rounded-lg hover:bg-white text-stone-700 transition-colors cursor-pointer"
                    title={recipe.isHidden ? 'Unhide recipe' : 'Hide recipe'}
                  >
                    {recipe.isHidden ? <Eye size={13} className="text-amber-700" /> : <EyeOff size={13} />}
                  </button>

                  <button 
                    onClick={() => updateRecipe(recipe.id, { isLocked: !recipe.isLocked })}
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                      recipe.isLocked ? 'text-amber-600 hover:bg-amber-50' : 'text-stone-400 hover:text-stone-700 hover:bg-white'
                    }`}
                    title={recipe.isLocked ? 'Unlock recipe' : 'Lock recipe'}
                  >
                    {recipe.isLocked ? <Lock size={13} /> : <Unlock size={13} />}
                  </button>

                  <button 
                    onClick={() => handleDuplicate(recipe)}
                    className="p-1.5 rounded-lg hover:bg-white text-stone-700 transition-colors cursor-pointer"
                    title="Duplicate Recipe"
                  >
                    <Copy size={13} />
                  </button>

                  <button 
                    onClick={() => handleEdit(recipe)}
                    className="p-1.5 rounded-lg hover:bg-white text-stone-700 transition-colors cursor-pointer"
                    title="Edit Recipe"
                  >
                    <Pencil size={13} />
                  </button>

                  <button 
                    onClick={() => setRecipeToDelete(recipe)}
                    className="p-1.5 rounded-lg hover:bg-red-50 text-stone-500 hover:text-red-600 transition-colors cursor-pointer"
                    title={`Delete "${recipe.name}"`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              {/* Card Header Content */}
              <div className="p-4 sm:p-5 border-b border-stone-100 min-w-0">
                <div className="flex items-start justify-between gap-2 mb-2 min-w-0">
                  <h3 className="text-base sm:text-lg font-serif font-bold text-stone-900 leading-snug break-words line-clamp-2 min-w-0 flex-1" title={recipe.name}>
                    {recipe.name}
                  </h3>
                  {margin >= 70.0 ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 shrink-0 whitespace-nowrap">
                      <Check size={10} className="stroke-[3]" />
                      <span>{margin.toFixed(0)}% Margin</span>
                    </span>
                  ) : (
                    <button
                      onClick={() => {
                        const min70 = calculate70PercentMarginPrice(cogs);
                        updateRecipe(recipe.id, { retailPrice: min70 });
                      }}
                      className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 px-2 py-0.5 rounded-full border border-amber-200 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                      title="Auto-optimize price to 70% margin"
                    >
                      <AlertTriangle size={10} />
                      <span>{margin.toFixed(0)}% &bull; Set 70% (${calculate70PercentMarginPrice(cogs).toFixed(2)})</span>
                    </button>
                  )}
                </div>

                {/* Yarn Skein & Length Badge */}
                {totalYarnQty > 0 && (
                  <div className="mb-2.5 flex flex-col gap-1 w-full">
                    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200 max-w-full break-words w-fit">
                      🧶 Uses {totalYarnQty} {totalYarnQty === 1 ? 'skein' : 'skeins'} of yarn
                      {totalYarnLengthMeters > 0 && (
                        <span className="text-stone-500 font-normal">
                          &bull; Total 📏 {totalYarnLengthMeters.toLocaleString(undefined, {maximumFractionDigits: 4})}m ({Math.round(totalYarnLengthMeters * 1.09361)} yards)
                        </span>
                      )}
                    </div>
                    {clutchWarning && (
                      <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200 max-w-full">
                        <AlertTriangle size={12} className="text-amber-600 shrink-0" />
                        <span>Length is {Math.round(totalYarnLengthMeters * 1.09361)} yards (125 yards required per clutch)</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Price & Profit Strip */}
                <div className="flex justify-between items-end pt-3 border-t border-stone-100 gap-2 min-w-0">
                  <div className="min-w-0">
                    <p className="text-[10px] text-stone-400 uppercase tracking-wider font-bold truncate">Retail Price</p>
                    <p className="text-lg sm:text-xl font-serif font-bold text-stone-900 truncate">${retailPriceVal.toFixed(2)}</p>
                  </div>
                  <div className="text-center min-w-0">
                    <p className="text-[10px] text-stone-400 uppercase tracking-wider font-bold truncate">COGS</p>
                    <p className="text-xs sm:text-sm font-semibold text-stone-600 truncate">${cogs.toFixed(2)}</p>
                  </div>
                  <div className="text-right min-w-0">
                    <p className="text-[10px] text-stone-400 uppercase tracking-wider font-bold truncate">Est. Profit</p>
                    <p className={`text-sm sm:text-base font-bold truncate ${profit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      ${profit.toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>
              
              {/* Card Body - Blueprint Materials List */}
              <div className="p-4 bg-stone-50/50 flex-1 flex flex-col justify-between min-w-0">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-2 flex items-center gap-1 truncate">
                    <Layers size={12} className="shrink-0" /> Blueprint Materials ({sortedMaterials.length})
                  </p>
                  
                  <ul className="space-y-1.5 min-w-0">
                    {sortedMaterials.map((rm, i) => {
                      const material = findMaterial(materials, rm.materialId);
                      const isYarn = material ? (material.category === 'Yarn' || material.unit === 'skeins') : true;
                      const icon = material ? getMaterialCategoryIcon(material.category) : (isYarn ? '🧶' : '🔩');
                      const displayName = material?.name || (isYarn ? 'Yarn' : 'Material');
                      const displayUnit = material?.unit || (isYarn ? 'skeins' : 'units');
                      const displayQty = rm.quantity || 0;
                      const itemUnitCost = material?.unitCost !== undefined ? material.unitCost : (isYarn ? (yarnMaterials[0]?.unitCost || 0) : 0);
                      const lineTotal = itemUnitCost * displayQty;
                      const unitLabel = displayQty === 1 && displayUnit === 'skeins' ? 'skein' : displayUnit;

                      return (
                        <li key={i} className="text-xs flex items-center justify-between py-1.5 px-2.5 rounded-lg bg-white border border-stone-200 shadow-2xs gap-2 min-w-0">
                          <span className="text-stone-700 font-medium flex items-center gap-1.5 truncate min-w-0 flex-1" title={`${displayQty} ${unitLabel} ${displayName}`}>
                            <span className="shrink-0">{icon}</span>
                            <span className="truncate">{displayQty} {unitLabel} {displayName}</span>
                          </span>
                          <span className="text-stone-500 whitespace-nowrap font-mono text-[11px] font-semibold shrink-0">
                            ${lineTotal.toFixed(2)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>

                  {recipe.yarnLengthYards && recipe.yarnLengthYards > 0 && (
                    <div className="mt-3 text-[11px] text-stone-600 bg-blue-50/80 border border-blue-200/60 p-2 rounded-lg">
                      <span className="font-bold text-stone-700">Required Yarn: </span>{recipe.yarnLengthYards} yards
                    </div>
                  )}

                  {recipe.notes && recipe.notes.trim() !== '' && recipe.notes.trim() !== '[]' && recipe.notes.trim() !== '{}' && (
                    <div className="mt-3 text-[11px] text-stone-600 bg-amber-50/80 border border-amber-200/60 p-2 rounded-lg break-words overflow-hidden">
                      <span className="font-bold text-stone-700">Note: </span>{recipe.notes}
                    </div>
                  )}

                  {/* Pattern Guide Quick-Link */}
                  {(() => {
                    const rName = (recipe.name || '').toLowerCase();
                    const isChelsea = rName.includes('chelsea');
                    const isClutch = rName.includes('clutch') || rName.includes('sam');
                    if (!isChelsea && !isClutch) return null;

                    return (
                      <div className="mt-3 pt-3 border-t border-stone-200/80">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedPatternBase(isChelsea ? 'Chelsea' : 'Sam Clutch');
                            setActiveSubsection('patterns');
                          }}
                          className={`w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-2xs ${
                            isChelsea 
                              ? 'bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-200' 
                              : 'bg-purple-50 text-purple-900 hover:bg-purple-100 border border-purple-200'
                          }`}
                        >
                          <BookOpen size={13} />
                          <span>View {isChelsea ? 'Chelsea' : 'Sam Clutch'} Base Pattern</span>
                        </button>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          );
        })}
          </div>
        </div>
      )}
      </>
      )}

      {/* Delete Recipe Confirmation Modal */}
      {recipeToDelete && (
        <div 
          className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn"
          onClick={() => setRecipeToDelete(null)}
        >
          <div 
            className="bg-white rounded-xl max-w-sm w-full p-5 shadow-xl border border-stone-200 animate-scaleIn"
            onClick={e => e.stopPropagation()}
          >
            <h3 className="text-base font-serif font-bold text-stone-900 mb-1">Delete Recipe</h3>
            <p className="text-xs text-stone-500 mb-4">
              Are you sure you want to delete <strong className="text-stone-900">"{recipeToDelete.name}"</strong>? This blueprint will be removed from your catalog.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRecipeToDelete(null)}
                className="px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteRecipe(recipeToDelete.id);
                  setRecipeToDelete(null);
                  if (editingId === recipeToDelete.id) {
                    resetForm();
                  }
                  setSaveSuccessMessage(`Recipe "${recipeToDelete.name}" deleted.`);
                  setTimeout(() => setSaveSuccessMessage(null), 2500);
                }}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors cursor-pointer shadow-sm"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Studio Bag Photo Picker Modal */}
      <BagPhotoPickerModal
        isOpen={isPhotoPickerOpen}
        onClose={() => setIsPhotoPickerOpen(false)}
        currentPhotoUrl={imageUrl}
        targetBagName={name || 'Recipe Blueprint'}
        materials={materials}
        recipes={recipes}
        onSelectPhoto={(url) => {
          setImageUrl(url);
        }}
      />
    </div>
  );
}
