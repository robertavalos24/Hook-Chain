import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useAppContext, DEFAULT_CATEGORIES, getCommittedStockMap } from '../store';
import { 
  Pencil, 
  Trash2, 
  Search, 
  Plus, 
  Package, 
  AlertTriangle, 
  Minus, 
  Check, 
  X, 
  Tag, 
  ExternalLink,
  ShieldCheck,
  Sparkles,
  Crown,
  Layers,
  Link as LinkIcon,
  SlidersHorizontal,
  DollarSign,
  TrendingUp,
  Percent,
  Upload,
  Camera,
  Image as ImageIcon,
  CheckCircle2,
  RefreshCw,
  Cloud,
  ShoppingBag,
  Eye,
  EyeOff,
  Printer,
  PieChart,
  BarChart2,
  Sliders,
  CheckSquare,
  Square,
  ShoppingCart
} from 'lucide-react';
import { Material, PurchasePackageType } from '../types';
import { compressAndReadImage } from '../utils/imageUtils';
import { ReadyMadeBagModal } from './ReadyMadeBagModal';
import { resolveReadyMadeBagPhoto } from '../utils/bagPhotoResolver';
import { handleImageErrorFallback } from '../utils/bagPhotoRegistry';
import { getMaterialColorSwatch } from '../utils/colorSwatchHelper';
import { ProjectYieldCalculatorModal, calculateAllRecipeYields } from './materials/ProjectYieldCalculator';
import { RestockReorderDrawer } from './materials/RestockReorderDrawer';
import { CapitalValuationAnalyticsModal } from './materials/CapitalValuationAnalytics';
import { BulkManagementBar } from './materials/BulkManagementBar';
import { PrintableBinLabelsModal } from './materials/PrintableBinLabelsModal';
import { 
  YARN_TYPES, 
  inferYarnType, 
  calculate70PercentMarginPrice, 
  getYarnMaterialPremium,
  KNOWN_BRANDS,
  BRAND_PRESETS,
  inferBrand,
  getMaterialBrandPremium,
  isPremiumYarn,
  getYarnTier
} from '../utils/pricing';

const UNIT_PRESETS = [
  'skeins',
  'pieces',
  'grams',
  'yards',
  'meters',
  'rolls',
  'sets'
];

const CATEGORY_STYLES: Record<string, { bg: string; text: string; border: string; dot: string }> = {
  'Yarn': { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200', dot: 'bg-purple-500' },
  'Hardware': { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', dot: 'bg-amber-500' },
  'Chains & Straps': { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200', dot: 'bg-blue-500' },
  'Lining & Fabric': { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', dot: 'bg-emerald-500' },
  'Ready-Made Bags': { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200', dot: 'bg-rose-500' },
  'Accessories': { bg: 'bg-pink-50', text: 'text-pink-700', border: 'border-pink-200', dot: 'bg-pink-500' },
  'Packaging': { bg: 'bg-stone-100', text: 'text-stone-700', border: 'border-stone-200', dot: 'bg-stone-500' },
  'Other': { bg: 'bg-zinc-100', text: 'text-zinc-700', border: 'border-zinc-200', dot: 'bg-zinc-500' },
};

function getCategoryStyle(cat: string) {
  if (CATEGORY_STYLES[cat]) return CATEGORY_STYLES[cat];
  return { bg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-200', dot: 'bg-teal-500' };
}

export function Materials() {
  const { 
    materials, 
    recipes,
    customCategories, 
    addCustomCategory, 
    deleteCustomCategory,
    deletedBrands,
    deleteBrand,
    addMaterial, 
    updateMaterial, 
    deleteMaterial,
    orders,
    forceSync,
    isLoadingCloud,
    gasUrl,
    lastBackupTime,
    hideSoldOutReadyMadeBags: hideSoldOut,
    setHideSoldOutReadyMadeBags: setHideSoldOut
  } = useAppContext();
  
  const committedStockMap = useMemo(() => getCommittedStockMap(orders, recipes, materials), [orders, recipes, materials]);

  // Filtering & Search
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('All');
  const [selectedBrandFilter, setSelectedBrandFilter] = useState('All');
  const [selectedYarnTierFilter, setSelectedYarnTierFilter] = useState<'All' | 'Basic' | 'Premium'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  // Modals & Confirmation States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isReadyMadeModalOpen, setIsReadyMadeModalOpen] = useState(false);
  const [isBrandTierModalOpen, setIsBrandTierModalOpen] = useState(false);
  const [isBrandManagerOpen, setIsBrandManagerOpen] = useState(false);
  const [targetBrandForTier, setTargetBrandForTier] = useState<string>('Mooaske');
  const [batchBrandPremiumValue, setBatchBrandPremiumValue] = useState<string>('10');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [materialToDelete, setMaterialToDelete] = useState<Material | null>(null);
  const [categoryToDelete, setCategoryToDelete] = useState<string | null>(null);
  const [recentlyAdjustedId, setRecentlyAdjustedId] = useState<string | null>(null);
  const [saveNotification, setSaveNotification] = useState<string | null>(null);

  // New Feature Enhancement Modals & Multi-Select
  const [selectedMaterialIds, setSelectedMaterialIds] = useState<Set<string>>(new Set());
  const [isYieldModalOpen, setIsYieldModalOpen] = useState(false);
  const [isRestockDrawerOpen, setIsRestockDrawerOpen] = useState(false);
  const [isAnalyticsModalOpen, setIsAnalyticsModalOpen] = useState(false);
  const [isPrintLabelsModalOpen, setIsPrintLabelsModalOpen] = useState(false);

  // Form Fields
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('Yarn');
  const [customCategory, setCustomCategory] = useState('');
  const [unitCost, setUnitCost] = useState('');
  const [stock, setStock] = useState('');
  const [unit, setUnit] = useState('skeins');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [yarnType, setYarnType] = useState('Standard Cotton / Acrylic');
  const [premiumSurcharge, setPremiumSurcharge] = useState('');
  const [retailSurcharge, setRetailSurcharge] = useState('');
  const [link, setLink] = useState('');
  const [purchasePackageType, setPurchasePackageType] = useState<PurchasePackageType>('single');
  const [packageQuantity, setPackageQuantity] = useState('1');
  const [packagePrice, setPackagePrice] = useState('');
  const [gramsPerUnit, setGramsPerUnit] = useState('');
  const [lengthMeters, setLengthMeters] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [colorHex, setColorHex] = useState('');
  
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // Amazon Import state
  const [amazonUrl, setAmazonUrl] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState('');

  // All Categories
  const allCategories = useMemo(() => {
    const cats = new Set<string>();
    DEFAULT_CATEGORIES.forEach(c => cats.add(c));
    customCategories.forEach(c => {
      if (c && c.trim()) cats.add(c.trim());
    });
    materials.forEach(m => {
      if (m.category && m.category.trim()) cats.add(m.category.trim());
    });
    return Array.from(cats);
  }, [materials, customCategories]);

  // All Unique Brands in Inventory
  const allBrands = useMemo(() => {
    const brandsSet = new Set<string>();
    KNOWN_BRANDS.forEach(b => {
      // Check if at least one material belongs to this known brand or matches its name
      if (materials.some(m => (m.brand && m.brand.toLowerCase() === b.toLowerCase()) || (m.name && m.name.toLowerCase().includes(b.toLowerCase())))) {
        brandsSet.add(b);
      }
    });
    materials.forEach(m => {
      const explicit = m.brand?.trim();
      if (explicit) {
        brandsSet.add(explicit);
      } else {
        const inferred = inferBrand(m);
        if (inferred) brandsSet.add(inferred);
      }
    });
    return Array.from(brandsSet);
  }, [materials]);

  // Basic vs Premium Yarn Breakdown
  const allYarns = useMemo(() => {
    return materials.filter(m => m.category === 'Yarn' || m.unit === 'skeins' || (m.name && m.name.toLowerCase().includes('yarn')));
  }, [materials]);

  const basicYarns = useMemo(() => allYarns.filter(m => !isPremiumYarn(m)), [allYarns]);
  const premiumYarns = useMemo(() => allYarns.filter(m => isPremiumYarn(m)), [allYarns]);

  const basicYarnSkeins = useMemo(() => basicYarns.reduce((sum, m) => sum + (m.stock || 0), 0), [basicYarns]);
  const premiumYarnSkeins = useMemo(() => premiumYarns.reduce((sum, m) => sum + (m.stock || 0), 0), [premiumYarns]);

  // Brand Stats & Premium Breakdown
  const brandStats = useMemo(() => {
    const map = new Map<string, { count: number; totalStock: number; avgCost: number; maxPremium: number; itemsWithPremium: number }>();
    
    materials.forEach(m => {
      const b = m.brand?.trim() || inferBrand(m) || 'Unbranded';
      const prem = getMaterialBrandPremium(m);
      const current = map.get(b) || { count: 0, totalStock: 0, avgCost: 0, maxPremium: 0, itemsWithPremium: 0 };
      
      current.count += 1;
      current.totalStock += (m.stock || 0);
      current.avgCost += (m.unitCost || 0);
      if (prem > current.maxPremium) current.maxPremium = prem;
      if (prem > 0) current.itemsWithPremium += 1;
      
      map.set(b, current);
    });

    return map;
  }, [materials]);

  // Total Premium Items Count
  const totalPremiumBrandItems = useMemo(() => {
    return materials.filter(m => getMaterialBrandPremium(m) > 0).length;
  }, [materials]);

  // Duplicate Check
  const duplicatesSet = useMemo(() => {
    const counts = new Map<string, number>();
    materials.forEach(m => {
      const key = m.name.trim().toLowerCase();
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    });
    const dups = new Set<string>();
    materials.forEach(m => {
      const key = m.name.trim().toLowerCase();
      if (key && (counts.get(key) || 0) > 1) {
        dups.add(m.id);
      }
    });
    return dups;
  }, [materials]);

  // Sold Out Items Count (Only counts Ready-Made Bags)
  const soldOutCount = useMemo(() => {
    return materials.filter(m => (m.stock || 0) <= 0 && (m.category === 'Ready-Made Bags' || m.unit === 'bags')).length;
  }, [materials]);

  // Filtered and Sorted Materials
  const filteredMaterials = useMemo(() => {
    return materials
      .filter(m => {
        // Sold out filter (Only apply to ready-made bags)
        const isReadyMade = m.category === 'Ready-Made Bags' || m.unit === 'bags';
        if (hideSoldOut && (m.stock || 0) <= 0 && isReadyMade) {
          return false;
        }

        const isYarn = m.category === 'Yarn' || m.unit === 'skeins' || (m.name && m.name.toLowerCase().includes('yarn'));
        const matchesCategory = selectedCategoryFilter === 'All' || m.category === selectedCategoryFilter;
        
        const matBrand = m.brand?.trim() || inferBrand(m) || 'Unbranded';
        const matchesBrand = selectedBrandFilter === 'All' || 
          (selectedBrandFilter === 'Unbranded' ? (!m.brand && !inferBrand(m)) : matBrand.toLowerCase() === selectedBrandFilter.toLowerCase());
        
        const matchesYarnTier = selectedYarnTierFilter === 'All' || (
          isYarn && (selectedYarnTierFilter === 'Premium' ? isPremiumYarn(m) : !isPremiumYarn(m))
        );

        const matchesSearch = searchQuery.trim() === '' || 
          m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (m.category && m.category.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (m.brand && m.brand.toLowerCase().includes(searchQuery.toLowerCase())) ||
          matBrand.toLowerCase().includes(searchQuery.toLowerCase());

        return matchesCategory && matchesBrand && matchesYarnTier && matchesSearch;
      })
      .sort((a, b) => {
        const isReadyMadeA = a.category === 'Ready-Made Bags' || a.unit === 'bags';
        const isReadyMadeB = b.category === 'Ready-Made Bags' || b.unit === 'bags';

        // When viewing Ready-Made Bags or comparing two ready-made bags, sort by availability then alphabetical order
        if (isReadyMadeA && isReadyMadeB) {
          const aAvailable = (a.stock || 0) > 0 ? 1 : 0;
          const bAvailable = (b.stock || 0) > 0 ? 1 : 0;
          if (aAvailable !== bAvailable) {
            return bAvailable - aAvailable; // In-stock first
          }
          return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
        }

        const catCompare = (a.category || 'Other').localeCompare(b.category || 'Other');
        if (catCompare !== 0) return catCompare;

        // Within same category, check availability then name
        const aAvailable = (a.stock || 0) > 0 ? 1 : 0;
        const bAvailable = (b.stock || 0) > 0 ? 1 : 0;
        if (aAvailable !== bAvailable) {
          return bAvailable - aAvailable;
        }

        return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
      });
  }, [materials, selectedCategoryFilter, selectedBrandFilter, selectedYarnTierFilter, searchQuery, hideSoldOut]);

  // Summary Metrics
  const totalValue = useMemo(() => {
    return materials.reduce((sum, m) => sum + ((m.stock || 0) * (m.unitCost || 0)), 0);
  }, [materials]);

  const totalYarnSkeins = useMemo(() => {
    return materials
      .filter(m => m.category === 'Yarn' || m.unit === 'skeins')
      .reduce((sum, m) => sum + (m.stock || 0), 0);
  }, [materials]);

  const lowStockCount = useMemo(() => {
    return materials.filter(m => {
      const onOrder = committedStockMap.get(m.id) || 0;
      return onOrder > 0 && (m.stock || 0) < onOrder;
    }).length;
  }, [materials, committedStockMap]);

  // Total items needing reorder (Stock <= Threshold)
  const totalReorderNeededCount = useMemo(() => {
    return materials.filter(m => {
      const isReadyMade = m.category === 'Ready-Made Bags' || m.unit === 'bags';
      if (isReadyMade) return false;
      const threshold = m.lowStockThreshold !== undefined ? m.lowStockThreshold : 5;
      return (m.stock || 0) <= threshold;
    }).length;
  }, [materials]);

  // Craftable bags calculation across all recipes
  const totalCraftableBagsSummary = useMemo(() => {
    const yields = calculateAllRecipeYields(recipes, materials);
    return yields.reduce((sum, y) => sum + y.maxUnits, 0);
  }, [recipes, materials]);

  // Recipe usage map (which recipes require each material)
  const materialRecipeUsageMap = useMemo(() => {
    const map = new Map<string, { recipeName: string; recipeId: string; qty: number }[]>();
    recipes.forEach(r => {
      (r.materials || []).forEach(rm => {
        if (!rm.materialId) return;
        const list = map.get(rm.materialId) || [];
        list.push({ recipeName: r.name, recipeId: r.id, qty: rm.quantity || 1 });
        map.set(rm.materialId, list);
      });
    });
    return map;
  }, [recipes]);

  // Multi-select actions
  const handleToggleSelect = (id: string) => {
    setSelectedMaterialIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSelectAllVisible = () => {
    if (selectedMaterialIds.size >= filteredMaterials.length && filteredMaterials.length > 0) {
      setSelectedMaterialIds(new Set());
    } else {
      setSelectedMaterialIds(new Set(filteredMaterials.map(m => m.id)));
    }
  };

  const handleClearSelection = () => {
    setSelectedMaterialIds(new Set());
  };

  const handleBulkUpdateCategory = (newCategory: string) => {
    selectedMaterialIds.forEach(id => {
      updateMaterial(id, { category: newCategory });
    });
    setSaveNotification(`✓ Updated category to "${newCategory}" for ${selectedMaterialIds.size} items`);
    setTimeout(() => setSaveNotification(null), 3500);
    setSelectedMaterialIds(new Set());
  };

  const handleBulkUpdateBrand = (newBrand: string, newPremium?: number) => {
    const finalPrem = newPremium !== undefined && newPremium > 0 ? newPremium : 0;
    selectedMaterialIds.forEach(id => {
      updateMaterial(id, { 
        brand: newBrand || undefined,
        premiumSurcharge: finalPrem,
        brandPremium: finalPrem,
        retailSurcharge: finalPrem
      });
    });
    setSaveNotification(`✓ Updated brand "${newBrand}" and synced surcharge ($${finalPrem.toFixed(2)}) for ${selectedMaterialIds.size} items`);
    setTimeout(() => setSaveNotification(null), 3500);
    setSelectedMaterialIds(new Set());
  };

  const handleBulkUpdateThreshold = (threshold: number) => {
    selectedMaterialIds.forEach(id => {
      updateMaterial(id, { lowStockThreshold: threshold });
    });
    setSaveNotification(`✓ Updated alert threshold to ${threshold} for ${selectedMaterialIds.size} items`);
    setTimeout(() => setSaveNotification(null), 3500);
    setSelectedMaterialIds(new Set());
  };

  const handleBulkAdjustStock = (delta: number) => {
    selectedMaterialIds.forEach(id => {
      const m = materials.find(mat => mat.id === id);
      if (m) {
        const newStock = Math.max(0, parseFloat(((m.stock || 0) + delta).toFixed(5)));
        updateMaterial(id, { stock: newStock });
      }
    });
    setSaveNotification(`✓ Adjusted stock (${delta > 0 ? `+${delta}` : delta}) for ${selectedMaterialIds.size} items`);
    setTimeout(() => setSaveNotification(null), 3500);
  };

  const handleBulkDelete = () => {
    const count = selectedMaterialIds.size;
    selectedMaterialIds.forEach(id => {
      deleteMaterial(id);
    });
    setSaveNotification(`✓ Deleted ${count} materials from catalog`);
    setTimeout(() => setSaveNotification(null), 3500);
    setSelectedMaterialIds(new Set());
  };

  // Direct Stock Adjust (+/-)
  const handleAdjustStock = (material: Material, delta: number) => {
    const newStock = Math.max(0, parseFloat(((material.stock || 0) + delta).toFixed(5)));
    updateMaterial(material.id, { stock: newStock });
    triggerPulse(material.id);
  };

  const handleStockInputChange = (material: Material, val: string) => {
    const parsed = parseFloat(val);
    if (!isNaN(parsed) && parsed >= 0) {
      updateMaterial(material.id, { stock: parsed });
      triggerPulse(material.id);
    }
  };

  const triggerPulse = (id: string) => {
    setRecentlyAdjustedId(id);
    setTimeout(() => setRecentlyAdjustedId(prev => prev === id ? null : prev), 1200);
  };

  // Category submission
  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    addCustomCategory(trimmed);
    setSelectedCategoryFilter(trimmed);
    setNewCategoryName('');
    setIsCreatingCategory(false);
  };

  // Handle Image File Upload & Compression
  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingImage(true);
    try {
      const compressed = await compressAndReadImage(file, 900, 900, 0.85);
      setImageUrl(compressed);
    } catch (err) {
      console.warn('Failed to compress image:', err);
    } finally {
      setIsUploadingImage(false);
      if (imageInputRef.current) imageInputRef.current.value = '';
    }
  };

  // Open Modal for Add / Edit
  const openAddModal = () => {
    setName('');
    setBrand(selectedBrandFilter !== 'All' && selectedBrandFilter !== 'Unbranded' ? selectedBrandFilter : '');
    setCategory(selectedCategoryFilter !== 'All' ? selectedCategoryFilter : 'Yarn');
    setCustomCategory('');
    setUnitCost('');
    setStock('');
    setUnit(selectedCategoryFilter === 'Yarn' ? 'skeins' : 'pieces');
    setLowStockThreshold('5');
    setYarnType('Standard Cotton / Acrylic');
    setPremiumSurcharge('');
    setRetailSurcharge('');
    setLink('');
    setPurchasePackageType('single');
    setPackageQuantity('1');
    setPackagePrice('');
    setGramsPerUnit('');
    setLengthMeters('');
    setDescription('');
    setImageUrl('');
    setColorHex('');
    setIsUploadingImage(false);
    setAmazonUrl('');
    setIsImporting(false);
    setImportError('');
    setEditingId(null);
    setIsModalOpen(true);
  };

  const handleAmazonImport = async () => {
    if (!amazonUrl) {
      setImportError('Please enter a valid Amazon product URL.');
      return;
    }
    if (!amazonUrl.toLowerCase().includes('amazon.com') && !amazonUrl.toLowerCase().includes('amzn.to') && !amazonUrl.toLowerCase().includes('amazon.')) {
      setImportError('Please enter a valid Amazon URL (e.g. https://www.amazon.com/dp/...)');
      return;
    }

    setIsImporting(true);
    setImportError('');

    try {
      
      let res = null;
      let clientRetries = 3;
      while (clientRetries > 0) {
        try {
          res = await fetch('/api/yarn/parse-amazon', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: amazonUrl }),
          });
          break;
        } catch (fetchErr) {
          clientRetries--;
          if (clientRetries === 0) throw fetchErr;
          console.warn("Network blip, retrying in 3 seconds...");
          await new Promise(r => setTimeout(r, 3000));
        }
      }


      if (!res.ok) {
        const textError = await res.text();
        let errorData: any = {};
        try { errorData = JSON.parse(textError); } catch(e) {}
        throw new Error(errorData.error || `HTTP error! status: ${res.status}`);
      }

      const textRes = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(textRes);
      } catch(e) {
        if (textRes.includes('<title>Starting Server</title>')) {
          throw new Error("Server is restarting. Please wait a moment and try again.");
        }
        throw new Error("Invalid response from server. Please try again.");
      }
      
      // Auto-populate states based on extracted information
      let cleanName = data.color || data.name;
      if (cleanName) {
        cleanName = cleanName.replace(/\b(?:yarn|pack|t-shirt|crochet|thick|diy|knitting|blanket|bag|dolls|polyester|spandex|cotton|blend|fabric|skein|pcs|pieces)\b/gi, '').trim();
        cleanName = cleanName.replace(/^[\s\-*,]+|[\s\-*,]+$/g, '');
        if (cleanName.length > 2) setName(cleanName);
        else if (data.name) setName(data.name);
      }
      if (data.brand) setBrand(data.brand);
      
      setCategory('Yarn');
      setUnit('skeins');
      
      if (data.unitCost) {
        setUnitCost(data.unitCost.toString());
      }
      
      if (data.packageQuantity) {
        setPackageQuantity(data.packageQuantity.toString());
        setPurchasePackageType(data.packageQuantity > 1 ? 'pack' : 'single');
        if (data.unitCost) {
          // package price is unitCost
          setPackagePrice(data.unitCost.toString());
          // set unit cost to cost per unit
          setUnitCost((data.unitCost / data.packageQuantity).toFixed(5));
        }
      } else {
        setPackageQuantity('1');
        setPurchasePackageType('single');
      }

      if (data.gramsPerUnit) setGramsPerUnit(data.gramsPerUnit.toString());
      if (data.lengthMeters) setLengthMeters(data.lengthMeters.toString());
      if (data.description) setDescription(data.description);
      if (data.imageUrl) setImageUrl(data.imageUrl);
      if (data.yarnType) {
        setYarnType(data.yarnType);
      }
      if (data.link) setLink(data.link);

      // Successfully imported, clear Amazon URL input so they can see success
      setAmazonUrl('');
    } catch (err: any) {
      console.error('Amazon auto-fill error:', err);
      setImportError(err.message || 'Failed to auto-import from Amazon. Please check the URL and try again.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleEdit = (material: Material) => {
    
    if (material.category === 'Ready-Made Bags') {
      setEditingId(material.id);
      setIsReadyMadeModalOpen(true);
      return;
    }

    setName(material.name);
    setBrand(material.brand || inferBrand(material) || '');
    if (allCategories.includes(material.category)) {
      setCategory(material.category);
      setCustomCategory('');
    } else {
      setCategory('Custom');
      setCustomCategory(material.category);
    }
    setUnitCost(material.unitCost.toString());
    setStock(material.stock.toString());
    setUnit(material.unit);
    setLowStockThreshold(material.lowStockThreshold?.toString() || '5');
    setYarnType(material.yarnType || inferYarnType(material));
    
    const effPrem = getMaterialBrandPremium(material);
    const surchargeStr = effPrem > 0 ? effPrem.toString() : (material.premiumSurcharge !== undefined ? material.premiumSurcharge.toString() : (material.retailSurcharge !== undefined ? material.retailSurcharge.toString() : ''));
    setPremiumSurcharge(surchargeStr);
    setRetailSurcharge(surchargeStr);
    setLink(material.link || '');
    setDescription(material.description || '');
    setImageUrl(material.imageUrl || '');
    setColorHex(material.colorHex || '');
    setIsUploadingImage(false);
    
    const pkgType = material.purchasePackageType || (material.packageQuantity && material.packageQuantity > 1 ? (material.packageQuantity === 2 ? 'pair' : 'pack') : 'single');
    setPurchasePackageType(pkgType);
    setPackageQuantity(material.packageQuantity?.toString() || (pkgType === 'pair' ? '2' : '1'));
    setPackagePrice(
      material.packagePrice !== undefined 
        ? material.packagePrice.toString() 
        : (material.packageQuantity && material.packageQuantity > 1 ? (material.unitCost * material.packageQuantity).toFixed(2) : '')
    );
    setGramsPerUnit(material.gramsPerUnit !== undefined ? material.gramsPerUnit.toString() : '');
    setLengthMeters(material.lengthMeters !== undefined ? material.lengthMeters.toString() : '');

    setEditingId(material.id);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingId(null);
    setIsUploadingImage(false);
  };

  const handleSurchargeChange = (val: string) => {
    setPremiumSurcharge(val);
    setRetailSurcharge(val);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !unitCost || !stock || !unit) return;

    let finalCategory = category;
    if (category === 'Custom') {
      const trimmedCustom = customCategory.trim();
      finalCategory = trimmedCustom || 'Other';
      if (trimmedCustom) addCustomCategory(trimmedCustom);
    }

    const parsedPkgQty = parseFloat(packageQuantity);
    const finalPkgQty = !isNaN(parsedPkgQty) && parsedPkgQty > 1 ? parsedPkgQty : (purchasePackageType === 'pair' ? 2 : undefined);
    const parsedPkgPrice = parseFloat(packagePrice);
    const finalPkgPrice = !isNaN(parsedPkgPrice) && parsedPkgPrice > 0 ? parsedPkgPrice : undefined;

    const rawSurcharge = premiumSurcharge !== '' ? premiumSurcharge : retailSurcharge;
    const parsedSurcharge = rawSurcharge !== '' ? Math.max(0, parseFloat(rawSurcharge) || 0) : 0;
    
    const parsedGrams = gramsPerUnit !== '' ? parseFloat(gramsPerUnit) : undefined;
    const finalGrams = !isNaN(parsedGrams as number) && parsedGrams! > 0 ? parsedGrams : undefined;

    const parsedLength = lengthMeters !== '' ? parseFloat(lengthMeters) : undefined;
    const finalLength = !isNaN(parsedLength as number) && parsedLength! > 0 ? parsedLength : undefined;

    const payload = {
      name: name.trim(),
      brand: brand.trim() || undefined,
      category: finalCategory,
      unitCost: parseFloat(unitCost) || 0,
      stock: parseFloat(stock) || 0,
      unit,
      lowStockThreshold: parseFloat(lowStockThreshold) || 5,
      yarnType: finalCategory === 'Yarn' ? yarnType : undefined,
      premiumSurcharge: parsedSurcharge,
      brandPremium: parsedSurcharge,
      retailSurcharge: parsedSurcharge,
      link: link.trim() || undefined,
      purchasePackageType: purchasePackageType !== 'single' ? purchasePackageType : undefined,
      packageQuantity: finalPkgQty,
      packagePrice: finalPkgPrice,
      gramsPerUnit: finalCategory === 'Yarn' || unit === 'skeins' ? finalGrams : undefined,
      lengthMeters: finalCategory === 'Yarn' || unit === 'skeins' ? finalLength : undefined,
      description: description.trim() || undefined,
      imageUrl: imageUrl.trim() || undefined,
      colorHex: (finalCategory === 'Yarn' || unit === 'skeins') && colorHex.trim() ? colorHex.trim() : undefined,
    };

    if (editingId) {
      updateMaterial(editingId, payload);
      setSaveNotification(`✓ Updated "${name.trim()}"`);
    } else {
      addMaterial(payload);
      setSaveNotification(`✓ Saved "${name.trim()}" to Inventory`);
    }

    setTimeout(() => {
      setSaveNotification(null);
    }, 3500);

    closeModal();
  };

  // Batch Apply Brand Premium Tier
  const handleApplyBatchBrandPremium = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetBrandForTier) return;
    const val = parseFloat(batchBrandPremiumValue) || 0;
    
    materials.forEach(m => {
      const matBrand = m.brand?.trim() || inferBrand(m);
      if (matBrand && matBrand.toLowerCase() === targetBrandForTier.toLowerCase()) {
        updateMaterial(m.id, {
          brand: targetBrandForTier,
          premiumSurcharge: val > 0 ? val : 0,
          brandPremium: val > 0 ? val : 0,
          retailSurcharge: val > 0 ? val : 0
        });
      }
    });

    setIsBrandTierModalOpen(false);
  };

  return (
    <div className="p-4 sm:p-5 max-w-6xl mx-auto w-full space-y-3.5">
      {/* 1. Header with Title & Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-serif font-bold text-stone-900">Materials & Supplies</h1>
            {saveNotification && (
              <span className="inline-flex items-center gap-1 bg-emerald-50 border border-emerald-200 text-emerald-800 px-2.5 py-0.5 rounded-full text-xs font-semibold animate-fadeIn shadow-2xs">
                <CheckCircle2 size={12} className="text-emerald-600" />
                <span>{saveNotification}</span>
              </span>
            )}
          </div>
          <p className="text-stone-500 text-xs sm:text-sm mt-0.5">
            Manage your yarn stock, hardware, brands, and premium surcharge tiers.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
          {gasUrl && (
            <button
              type="button"
              onClick={() => forceSync()}
              disabled={isLoadingCloud}
              className="inline-flex items-center gap-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 border border-stone-200 px-2.5 py-2 rounded-xl font-semibold text-xs transition-colors cursor-pointer"
              title="Sync inventory changes to Google Sheets backend"
            >
              <Cloud size={13} className={isLoadingCloud ? 'animate-pulse text-blue-600' : 'text-stone-500'} />
              <span>{isLoadingCloud ? 'Syncing...' : 'Sync Cloud'}</span>
            </button>
          )}

          <button 
            type="button"
            onClick={() => setIsYieldModalOpen(true)}
            className="inline-flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 px-3 py-2 rounded-xl font-semibold text-xs transition-colors shadow-2xs cursor-pointer"
            title="Calculate how many complete bags you can craft right now with on-hand materials"
          >
            <span>🧵</span>
            <span className="hidden sm:inline">Bags You Can Make</span>
            <span className="sm:hidden">Yields</span>
            <span className="bg-emerald-200/80 text-emerald-950 text-[10px] font-bold px-1.5 py-0.2 rounded-full">
              {totalCraftableBagsSummary}
            </span>
          </button>

          <button 
            type="button"
            onClick={() => setIsRestockDrawerOpen(true)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl font-semibold text-xs transition-colors shadow-2xs cursor-pointer border ${
              totalReorderNeededCount > 0 
                ? 'bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300' 
                : 'bg-stone-100 hover:bg-stone-200 text-stone-700 border-stone-200'
            }`}
            title="Open Smart Restock & Reorder List"
          >
            <ShoppingCart size={13} className={totalReorderNeededCount > 0 ? 'text-amber-700' : 'text-stone-500'} />
            <span className="hidden sm:inline">Restock List</span>
            <span className="sm:hidden">Restock</span>
            {totalReorderNeededCount > 0 && (
              <span className="bg-amber-500 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full">
                {totalReorderNeededCount}
              </span>
            )}
          </button>

          <button 
            type="button"
            onClick={() => setIsPrintLabelsModalOpen(true)}
            className="inline-flex items-center gap-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 border border-stone-200 px-2.5 py-2 rounded-xl font-semibold text-xs transition-colors cursor-pointer"
            title="Print Shelf & Bin Labels"
          >
            <Printer size={13} className="text-stone-600" />
            <span className="hidden md:inline">Bin Labels</span>
          </button>

          <button 
            type="button"
            onClick={() => {
              if (allBrands.length > 0) setTargetBrandForTier(allBrands[0]);
              setIsBrandTierModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/80 px-2.5 py-2 rounded-xl font-semibold text-xs transition-colors shadow-2xs cursor-pointer"
            title="Configure premium price surcharge across an entire brand"
          >
            <Sparkles size={13} className="text-amber-700" />
            <span className="hidden lg:inline">Brand Surcharges</span>
          </button>

          <button 
            onClick={() => { setEditingId(null); setIsReadyMadeModalOpen(true); }}
            className="inline-flex items-center gap-1.5 bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-200/50 px-3 py-2 rounded-xl font-bold text-xs sm:text-sm transition-colors shadow-sm cursor-pointer"
          >
            <ShoppingBag size={14} />
            <span className="hidden sm:inline">Add Ready-Made</span>
            <span className="sm:hidden">Ready-Made</span>
          </button>
          <button 
            onClick={() => {
              openAddModal();
              setTimeout(() => {
                const inp = document.querySelector('[placeholder="Paste Amazon link here..."]') as HTMLInputElement;
                if (inp) inp.focus();
              }, 150);
            }}
            className="inline-flex items-center gap-1.5 bg-purple-900 hover:bg-purple-850 text-white px-3 py-2 rounded-xl font-semibold text-xs sm:text-sm transition-colors shadow-sm cursor-pointer"
          >
            <Sparkles size={13} className="text-purple-200 animate-pulse" />
            <span className="hidden sm:inline">Amazon Import</span>
          </button>
          <button 
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 bg-stone-900 hover:bg-stone-800 text-white px-3.5 py-2 rounded-xl font-medium text-xs sm:text-sm transition-colors shadow-sm cursor-pointer"
          >
            <Plus size={14} />
            <span>Add</span>
          </button>
        </div>
      </div>

      {/* 2. Enhanced Top Stats Strip with Interactive Capital Analytics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="bg-white px-3 py-2.5 rounded-xl border border-stone-200 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-stone-500 text-[11px] font-medium">🧶 Basic Yarn</div>
            <div className="text-base font-bold text-stone-900">
              {basicYarns.length} <span className="text-[11px] font-normal text-stone-500">types ({basicYarnSkeins.toFixed(1)} sk)</span>
            </div>
          </div>
          <span className="text-[10px] font-semibold text-stone-500 bg-stone-100 px-1.5 py-0.5 rounded">
            $0 Surcharge
          </span>
        </div>
        
        <div className="bg-gradient-to-br from-amber-50/70 to-white px-3 py-2.5 rounded-xl border border-amber-200/80 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-amber-900 text-[11px] font-semibold flex items-center gap-1">
              <Sparkles size={11} className="text-amber-600" />
              <span>✨ Premium Yarn</span>
            </div>
            <div className="text-base font-bold text-amber-950">
              {premiumYarns.length} <span className="text-[11px] font-normal text-amber-800">types ({premiumYarnSkeins.toFixed(1)} sk)</span>
            </div>
          </div>
          <span className="text-[10px] font-bold px-1.5 py-0.5 bg-amber-100 text-amber-900 rounded border border-amber-200">
            Upgraded
          </span>
        </div>

        <div className="bg-white px-3 py-2.5 rounded-xl border border-stone-200 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-stone-500 text-[11px] font-medium flex items-center gap-1">
              <Crown size={11} className="text-amber-600" />
              <span>Brands &amp; Tiers</span>
            </div>
            <div className="text-base font-bold text-stone-900">
              {allBrands.length} <span className="text-[11px] font-normal text-stone-500">brands</span>
            </div>
          </div>
          <span className="text-[10px] font-semibold text-stone-600 bg-stone-100 px-1.5 py-0.5 rounded">
            {totalPremiumBrandItems} premium
          </span>
        </div>

        <div 
          onClick={() => setIsAnalyticsModalOpen(true)}
          className="bg-white hover:bg-emerald-50/40 px-3 py-2.5 rounded-xl border border-stone-200 hover:border-emerald-300 shadow-2xs flex items-center justify-between transition-all cursor-pointer group"
          title="Click to view detailed Capital Valuation & Inventory Analytics"
        >
          <div>
            <div className="text-stone-500 group-hover:text-emerald-900 text-[11px] font-medium flex items-center gap-1">
              <PieChart size={11} className="text-emerald-700" />
              <span>Inventory Value</span>
            </div>
            <div className="text-base font-bold text-emerald-800 group-hover:text-emerald-950">
              ${totalValue.toFixed(2)}
            </div>
          </div>
          <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 group-hover:bg-emerald-100 px-2 py-0.5 rounded-md border border-emerald-200 flex items-center gap-1">
            <BarChart2 size={10} />
            <span>Analytics</span>
          </span>
        </div>
      </div>

      {/* 3. Consolidated Unified Filter & Search Bar */}
      <div className="bg-white p-3 rounded-2xl border border-stone-200 shadow-2xs space-y-2.5">
        {/* Row 1: Search & Category Tabs */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
            <button
              onClick={() => setSelectedCategoryFilter('All')}
              className={`px-2.5 py-1.2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategoryFilter === 'All'
                  ? 'bg-stone-900 text-white shadow-2xs'
                  : 'bg-stone-50 text-stone-600 hover:bg-stone-100 border border-stone-200/60'
              }`}
            >
              All ({materials.length})
            </button>

            {allCategories.map(cat => {
              const isSelected = selectedCategoryFilter === cat;
              const count = materials.filter(m => m.category === cat).length;
              const style = getCategoryStyle(cat);
              const isCustom = !DEFAULT_CATEGORIES.includes(cat);

              return (
                <div key={cat} className="relative group inline-flex items-center">
                  <button
                    onClick={() => setSelectedCategoryFilter(cat)}
                    className={`px-2.5 py-1.2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer border ${
                      isSelected
                        ? `${style.bg} ${style.text} ${style.border} font-bold shadow-2xs`
                        : 'bg-stone-50 text-stone-600 border-stone-200/60 hover:bg-stone-100'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                    <span>{cat}</span>
                    <span className="text-[10px] opacity-70">({count})</span>
                  </button>

                  {isCustom && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCategoryToDelete(cat);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-0.5 text-stone-400 hover:text-red-600 transition-opacity ml-0.5 cursor-pointer"
                      title={`Delete custom category "${cat}"`}
                    >
                      <X size={11} />
                    </button>
                  )}
                </div>
              );
            })}

            {isCreatingCategory ? (
              <form onSubmit={handleCreateCategory} className="inline-flex items-center gap-1 bg-stone-50 border border-stone-300 rounded-lg px-2 py-0.5">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={e => setNewCategoryName(e.target.value)}
                  placeholder="New..."
                  autoFocus
                  className="text-xs bg-transparent border-none outline-none w-20 font-medium text-stone-800"
                />
                <button type="submit" className="text-[10px] bg-stone-900 text-white px-1.5 py-0.5 rounded font-semibold cursor-pointer">
                  Add
                </button>
                <button type="button" onClick={() => setIsCreatingCategory(false)} className="text-stone-400 hover:text-stone-600 cursor-pointer">
                  <X size={11} />
                </button>
              </form>
            ) : (
              <button
                onClick={() => setIsCreatingCategory(true)}
                className="px-2 py-1 rounded-lg text-xs font-medium text-stone-500 hover:text-stone-800 hover:bg-stone-50 border border-dashed border-stone-300 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Plus size={11} />
                <span>Category</span>
              </button>
            )}
          </div>

          {/* Search Input */}
          <div className="relative w-full md:w-64 shrink-0">
            <Search className="absolute left-2.5 top-2 text-stone-400" size={13} />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Filter materials, brands, colors..."
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-xl focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-400 transition-colors"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-2 top-2 text-stone-400 hover:text-stone-600 cursor-pointer">
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Yarn Tier, Brand Filter, & Hide Sold Out Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-stone-100 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {/* Yarn Tier Filters */}
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider whitespace-nowrap mr-0.5">
                Tier:
              </span>
              <button
                onClick={() => setSelectedYarnTierFilter('All')}
                className={`px-2 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer border ${
                  selectedYarnTierFilter === 'All'
                    ? 'bg-stone-900 text-white border-stone-900 shadow-2xs'
                    : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                }`}
              >
                All Tiers
              </button>
              <button
                onClick={() => setSelectedYarnTierFilter('Basic')}
                className={`px-2 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1 cursor-pointer border ${
                  selectedYarnTierFilter === 'Basic'
                    ? 'bg-purple-900 text-white border-purple-900 shadow-2xs'
                    : 'bg-purple-50 text-purple-800 border-purple-200 hover:bg-purple-100'
                }`}
              >
                <span>🧶 Basic ({basicYarns.length})</span>
              </button>
              <button
                onClick={() => setSelectedYarnTierFilter('Premium')}
                className={`px-2 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1 cursor-pointer border ${
                  selectedYarnTierFilter === 'Premium'
                    ? 'bg-amber-900 text-white border-amber-900 shadow-2xs'
                    : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                }`}
              >
                <Sparkles size={11} className={selectedYarnTierFilter === 'Premium' ? 'text-amber-300' : 'text-amber-600'} />
                <span>✨ Premium ({premiumYarns.length})</span>
              </button>
            </div>

            {/* Brand Filter Dropdown / Quick Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider whitespace-nowrap mr-0.5">
                Brand:
              </span>
              <button 
                onClick={() => setIsBrandManagerOpen(true)}
                className="px-2 py-1 bg-stone-100 hover:bg-stone-200 text-stone-600 rounded-md text-[10px] font-bold uppercase transition-colors cursor-pointer"
                title="Manage Brands"
              >
                Manage
              </button>
              <select
                value={selectedBrandFilter}
                onChange={e => setSelectedBrandFilter(e.target.value)}
                className="text-xs bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1 text-stone-700 font-medium focus:outline-none focus:ring-1 focus:ring-stone-400 cursor-pointer"
              >
                <option value="All">All Brands ({materials.length})</option>
                {allBrands.map(b => {
                  const stats = brandStats.get(b);
                  const count = stats?.count || 0;
                  const maxPrem = stats?.maxPremium || 0;
                  return (
                    <option key={b} value={b}>
                      {b} ({count}){maxPrem > 0 ? ` [+$${maxPrem.toFixed(2)}]` : ''}
                    </option>
                  );
                })}
                {materials.some(m => !m.brand && !inferBrand(m)) && (
                  <option value="Unbranded">
                    Unbranded ({materials.filter(m => !m.brand && !inferBrand(m)).length})
                  </option>
                )}
              </select>
            </div>
          </div>

          {/* Hide Sold Out Items Toggle */}
          <button
            type="button"
            onClick={() => setHideSoldOut(!hideSoldOut)}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer border shrink-0 ${
              hideSoldOut
                ? 'bg-stone-900 text-white border-stone-900 shadow-2xs'
                : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
            }`}
            title="Toggle visibility of out-of-stock ready-made bags"
          >
            {hideSoldOut ? <EyeOff size={13} className="text-amber-400" /> : <Eye size={13} className="text-stone-500" />}
            <span>{hideSoldOut ? 'Hiding Sold Out Bags' : 'Hide Sold Out Bags'}</span>
            {soldOutCount > 0 && (
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                hideSoldOut ? 'bg-stone-800 text-amber-300' : 'bg-stone-200/80 text-stone-600'
              }`}>
                {soldOutCount} sold out
              </span>
            )}
          </button>
        </div>
      </div>

      {/* 4. Compact, Dense Materials Table */}
      <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200 text-left">
            <thead className="bg-stone-50/70 text-[11px] font-semibold text-stone-500 uppercase tracking-wider">
              <tr>
                <th className="py-2.5 px-3 w-9 text-center">
                  <input 
                    type="checkbox"
                    checked={filteredMaterials.length > 0 && selectedMaterialIds.size === filteredMaterials.length}
                    onChange={handleSelectAllVisible}
                    className="w-4 h-4 text-stone-900 border-stone-300 rounded focus:ring-stone-400 cursor-pointer"
                    title={selectedMaterialIds.size > 0 ? "Deselect All Visible" : "Select All Visible"}
                  />
                </th>
                <th className="py-2.5 px-3">Material &amp; Specification</th>
                <th className="py-2.5 px-3">Brand &amp; Category</th>
                <th className="py-2.5 px-3">Unit Cost</th>
                <th className="py-2.5 px-3">Yarn Tier &amp; Surcharge</th>
                <th className="py-2.5 px-3 text-center">Stock Level</th>
                <th className="py-2.5 px-3 text-center">On Order</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-xs sm:text-sm">
              {filteredMaterials.map(material => {
                const onOrderQty = committedStockMap.get(material.id) || 0;
                const isLowStock = onOrderQty > 0 && (material.stock ?? 0) < onOrderQty;
                const isRecentlyAdjusted = recentlyAdjustedId === material.id;
                const catStyle = getCategoryStyle(material.category || 'Other');
                const isYarn = material.category === 'Yarn' || material.unit === 'skeins';
                const isDuplicate = duplicatesSet.has(material.id);
                const isReadyMade = material.category === 'Ready-Made Bags' || material.unit === 'bags';
                const matBrand = isReadyMade ? '' : (material.brand?.trim() || inferBrand(material));
                const effPremium = getMaterialBrandPremium(material, materials);
                const isSelected = selectedMaterialIds.has(material.id);
                const colorSwatch = getMaterialColorSwatch(material);
                const recipeUsage = materialRecipeUsageMap.get(material.id);

                return (
                  <tr 
                    key={material.id} 
                    className={`transition-colors hover:bg-stone-50/80 ${isSelected ? 'bg-amber-50/40' : isRecentlyAdjusted ? 'bg-emerald-50/50' : ''}`}
                  >
                    {/* Checkbox Column */}
                    <td className="py-2 px-3 text-center">
                      <input 
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggleSelect(material.id)}
                        className="w-4 h-4 text-stone-900 border-stone-300 rounded focus:ring-stone-400 cursor-pointer"
                      />
                    </td>

                    {/* Material Name & Details */}
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2.5">
                        
{(() => {
  const isReadyMade = material.category === 'Ready-Made Bags' || material.unit === 'bags';
  if (isReadyMade) {
    const resolved = resolveReadyMadeBagPhoto(material, recipes, materials);
    if (resolved.imageUrl) {
      return (
        <div className="relative w-8 h-8 rounded-lg border border-stone-200 overflow-hidden bg-stone-100 shrink-0 shadow-2xs">
          <img 
            src={resolved.imageUrl || undefined} 
            alt={material.name} 
            referrerPolicy="no-referrer"
            onError={handleImageErrorFallback}
            className={`w-full h-full object-contain p-0.5 ${resolved.filterClass || ''}`} 
          />
          {colorSwatch && (
            <div 
              className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border border-white shadow-xs"
              style={{ backgroundColor: colorSwatch.hex }}
              title={`Color: ${colorSwatch.name}`}
            />
          )}
        </div>
      );
    }
  } else if (material.imageUrl && material.imageUrl.startsWith('#')) {
    return (
      <div 
        className="w-8 h-8 rounded-xl border border-stone-200/80 overflow-hidden shrink-0 shadow-2xs relative group/swatch cursor-pointer transition-transform hover:scale-105" 
        style={{ backgroundColor: material.imageUrl }}
        title={`Color Swatch: ${colorSwatch?.name || material.name} (${material.imageUrl})`}
      >
        <div 
          className="w-full h-full rounded-xl"
          style={{
            boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.12)',
            border: colorSwatch?.isLight ? '1px solid rgba(0,0,0,0.1)' : '1px solid rgba(255,255,255,0.15)',
          }}
        />
      </div>
    );
  } else if (material.imageUrl) {
    return (
      <div className="relative w-8 h-8 rounded-lg border border-stone-200 overflow-hidden bg-stone-100 shrink-0 shadow-2xs">
        <img 
          src={material.imageUrl || undefined} 
          alt={material.name} 
          referrerPolicy="no-referrer"
          onError={handleImageErrorFallback}
          className="w-full h-full object-cover" 
        />
        {colorSwatch && (
          <div 
            className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border border-white shadow-xs"
            style={{ backgroundColor: colorSwatch.hex }}
            title={`Color: ${colorSwatch.name}`}
          />
        )}
      </div>
    );
  } else if (colorSwatch) {
    // Primary Color Swatch Icon for Yarns & materials with colorways
    return (
      <div 
        className="w-8 h-8 rounded-xl border border-stone-200/90 overflow-hidden shrink-0 shadow-2xs relative group/swatch cursor-pointer transition-transform hover:scale-105 flex items-center justify-center"
        style={{ backgroundColor: colorSwatch.hex }}
        title={`Color: ${colorSwatch.name} (${colorSwatch.hex})`}
      >
        <div 
          className="w-full h-full rounded-xl"
          style={{
            boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.12)',
            border: colorSwatch.isLight ? '1px solid rgba(0,0,0,0.12)' : '1px solid rgba(255,255,255,0.18)',
          }}
        />
      </div>
    );
  } else if (material.category !== 'Yarn' && material.unit !== 'skeins' && material.link && (material.link.includes('amazon') || material.link.includes('amzn'))) {
    const asinMatch = material.link.match(/(?:dp|o|ASIN|a|product)\/([a-zA-Z0-9]{10})/i) || material.link.match(/([a-zA-Z0-9]{10})(?:[/?]|$)/);
    const asin = asinMatch ? asinMatch[1] : null;
    const amzImg = asin ? `https://images-na.ssl-images-amazon.com/images/P/${asin}.01.LZZZZZZZ.jpg` : null;
    
    return (
      <div className="w-8 h-8 rounded-lg border border-stone-200 overflow-hidden bg-white shrink-0 shadow-2xs flex items-center justify-center">
        {amzImg ? (
          <img 
            src={amzImg} 
            alt="Amazon Preview" 
            className="w-full h-full object-cover" 
            onError={(e) => {
              e.currentTarget.style.display = 'none';
              e.currentTarget.parentElement.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-stone-400"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>';
            }}
          />
        ) : (
          <LinkIcon size={14} className="text-stone-400" />
        )}
      </div>
    );
  } else if (material.link) {
    return (
      <div className="w-8 h-8 rounded-lg border border-stone-200 overflow-hidden bg-stone-50 shrink-0 shadow-2xs flex items-center justify-center">
        <LinkIcon size={14} className="text-stone-400" />
      </div>
    );
  }
  return (
    <div className="w-8 h-8 rounded-lg border border-stone-200 overflow-hidden bg-stone-50 shrink-0 shadow-2xs flex items-center justify-center">
      <Package size={14} className="text-stone-300" />
    </div>
  );
})()}
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-semibold text-stone-900">{material.name}</span>

                                {isDuplicate && (
                                  <span className="text-[9px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.2 rounded">
                                    Duplicate
                                  </span>
                                )}
                              </div>

                          <div className="flex items-center gap-2 mt-0.5 text-[11px] text-stone-500 flex-wrap">
                            {isYarn && (
                              <span className="text-purple-700 font-medium">
                                🧶 {material.yarnType || inferYarnType(material)}
                              </span>
                            )}
                            {isYarn && material.gramsPerUnit && (
                              <span className="text-stone-700 font-medium" title={`${material.gramsPerUnit} grams`}>
                                &bull; ⚖️ {material.gramsPerUnit}g
                              </span>
                            )}
                            {isYarn && material.lengthMeters && (
                              <span className="text-amber-800 font-semibold" title={`${material.lengthMeters} meters`}>
                                &bull; 📏 {Math.round(material.lengthMeters * 1.09361)} yds ({material.lengthMeters}m)
                              </span>
                            )}
                            {material.packageQuantity && material.packageQuantity > 1 && (
                              <span className="text-stone-400">
                                &bull; Sold in {material.purchasePackageType === 'pair' ? 'pairs (2)' : `packs of ${material.packageQuantity}`}
                              </span>
                            )}

                            {/* Recipe Usage Tag */}
                            {recipeUsage && recipeUsage.length > 0 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setIsYieldModalOpen(true);
                                }}
                                className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-1.5 py-0.2 rounded border border-emerald-200 transition-colors cursor-pointer"
                                title={`Used in ${recipeUsage.map(u => u.recipeName).join(', ')}. Click to calculate yield.`}
                              >
                                <span>🧵 In {recipeUsage.length} {recipeUsage.length === 1 ? 'recipe' : 'recipes'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Brand & Category Combined in compact view */}
                    <td className="py-2 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${catStyle.bg} ${catStyle.text} ${catStyle.border}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${catStyle.dot}`} />
                          <span>{material.category || 'Other'}</span>
                        </span>

                        {matBrand && (
                          <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium border ${
                            effPremium > 0 
                              ? 'bg-amber-50 text-amber-900 border-amber-200' 
                              : 'bg-stone-50 text-stone-600 border-stone-200'
                          }`}>
                            <Sparkles size={10} className={effPremium > 0 ? 'text-amber-600' : 'text-stone-400'} />
                            <span>{matBrand}</span>
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Unit Cost */}
                    <td className="py-2 px-3 whitespace-nowrap">
                      <div className="font-semibold text-stone-800 text-xs sm:text-sm">
                        ${(material.unitCost || 0).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 4})}
                        <span className="text-[11px] text-stone-400 font-normal"> / {material.unit || 'unit'}</span>
                      </div>
                      {material.packagePrice ? (
                        <div className="text-[10px] text-stone-400">
                          (${material.packagePrice.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 4})} / pack)
                        </div>
                      ) : isReadyMade && material.retailSurcharge && material.retailSurcharge > 0 ? (
                        <div className="text-[10px] text-emerald-700 font-semibold">
                          Retail: ${material.retailSurcharge.toFixed(2)}
                        </div>
                      ) : null}
                    </td>

                    {/* Tier / Surcharge */}
                    <td className="py-2 px-3 whitespace-nowrap">
                      {effPremium > 0 ? (
                        <span className="font-bold text-amber-900 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-300 text-xs inline-flex items-center gap-1 shadow-2xs">
                          <Sparkles size={11} className="text-amber-600" />
                          <span>✨ +${effPremium.toFixed(2)} Premium</span>
                        </span>
                      ) : (
                        <span className="text-stone-700 bg-stone-100 px-2 py-0.5 rounded-md border border-stone-200 text-xs inline-flex items-center gap-1 font-medium">
                          <span>{isReadyMade ? '🏷️ Retail' : isYarn ? '🧶' : '📦'} Basic ($0)</span>
                        </span>
                      )}
                    </td>

                    {/* Stock Stepper */}
                    <td className="py-2 px-3 whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleAdjustStock(material, -1)}
                          disabled={(material.stock ?? 0) <= 0}
                          className="w-6 h-6 flex items-center justify-center rounded-md bg-stone-100 hover:bg-stone-200 text-stone-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                          title="Decrease stock"
                        >
                          <Minus size={11} />
                        </button>

                        <input
                          type="number"
                          step="any"
                          min="0"
                          defaultValue={material.stock}
                          key={`${material.id}-${material.stock}`}
                          onBlur={e => handleStockInputChange(material, e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                          }}
                          className={`w-14 text-center text-xs font-bold py-0.5 px-1 rounded-md border focus:outline-none focus:ring-1 transition-colors ${
                            isLowStock 
                              ? 'bg-red-50 text-red-700 border-red-200 focus:ring-red-400' 
                              : 'bg-stone-50 hover:bg-white text-stone-900 border-stone-200 focus:ring-stone-400'
                          }`}
                        />

                        <button
                          type="button"
                          onClick={() => handleAdjustStock(material, 1)}
                          className="w-6 h-6 flex items-center justify-center rounded-md bg-stone-100 hover:bg-stone-200 text-stone-700 transition-colors cursor-pointer"
                          title="Increase stock"
                        >
                          <Plus size={11} />
                        </button>
                      </div>

                      {isLowStock && (
                        <div className="text-center mt-0.5">
                          <span className="text-[9px] font-bold text-red-600 uppercase tracking-wide">
                            Low Stock
                          </span>
                        </div>
                      )}
                    </td>

                    {/* On Order Quantity */}
                    <td className="py-2 px-3 whitespace-nowrap text-center">
                      {onOrderQty > 0 ? (
                        <span className="font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded text-xs border border-blue-200">
                          {onOrderQty} {material.unit}
                        </span>
                      ) : (
                        <span className="text-stone-300 text-xs">0</span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-2 px-3 whitespace-nowrap text-right align-middle">
                      <div className="flex flex-col items-end gap-1.5 justify-center h-full pt-1">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleEdit(material)}
                            className="p-1.5 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-md transition-colors cursor-pointer"
                            title="Edit Material"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => setMaterialToDelete(material)}
                            className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                            title="Delete Material"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                        {material.link && (
                          <a
                            href={material.link} 
                            target="_blank" 
                            rel="noreferrer" 
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 px-2 py-0.5 rounded transition-colors w-full justify-center max-w-[80px]"
                            title="Open Amazon / Vendor Link to Buy"
                          >
                            <span>Buy Link</span>
                            <ExternalLink size={10} />
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredMaterials.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-stone-500">
                    <Package className="mx-auto text-stone-300 mb-1.5" size={28} />
                    <p className="text-xs font-semibold text-stone-700">No materials or bags found.</p>
                    <p className="text-[11px] text-stone-400 mt-0.5 max-w-sm mx-auto">
                      {hideSoldOut && selectedCategoryFilter === 'Ready-Made Bags'
                        ? 'You are currently hiding sold out ready-made bags. Try turning off "Hide Sold Out Bags" or clearing your search filters.'
                        : (searchQuery || selectedBrandFilter !== 'All' || selectedCategoryFilter !== 'All' || selectedYarnTierFilter !== 'All'
                          ? 'Try clearing your filters or search query.' 
                          : 'Click "Add Material" or "Add Ready-Made Bag" to get started.')}
                    </p>
                    {hideSoldOut && (
                      <button
                        type="button"
                        onClick={() => setHideSoldOut(false)}
                        className="mt-2 text-xs font-bold text-stone-900 underline hover:text-stone-700 cursor-pointer"
                      >
                        Show All Items ({materials.length})
                      </button>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 6. Add / Edit Material Modal with Brand Area for Premium Price */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn overflow-y-auto" onClick={closeModal}>
          <div className="bg-white rounded-3xl p-6 max-w-xl w-full shadow-2xl border border-stone-200 relative max-h-[90vh] overflow-y-auto my-auto" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={closeModal}
              className="absolute top-5 right-5 text-stone-400 hover:text-stone-700 p-1.5 rounded-full hover:bg-stone-100 transition-colors"
            >
              <X size={18} />
            </button>

            <div className="mb-5">
              <h2 className="text-xl font-serif font-bold text-stone-900">
                {editingId ? 'Edit Material' : 'Add New Material'}
              </h2>
              <p className="text-xs text-stone-500 mt-1">
                Configure brand manufacturer, premium price surcharges, costs, and inventory.
              </p>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4">
              {/* Amazon Auto-Importer */}
              {!editingId && (
                <div className="p-4 bg-gradient-to-br from-purple-50 via-white to-purple-50/50 border border-purple-100 rounded-2xl shadow-xs space-y-2.5">
                  <div className="flex items-center gap-1.5">
                    <Sparkles size={14} className="text-purple-600" />
                    <span className="text-xs font-bold uppercase tracking-wider text-purple-900">
                      Smart Link Auto-Fill
                    </span>
                    <span className="text-[10px] font-bold text-purple-600 bg-purple-100/70 px-2 py-0.5 rounded-full ml-auto">
                      Auto-Lookup
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-500">
                    Paste a product link below to automatically scan and fill the brand, name, price, yardage, meters, and weight for you!
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Paste Amazon link here..."
                      value={amazonUrl}
                      onChange={e => setAmazonUrl(e.target.value)}
                      className="flex-1 bg-white border border-purple-200 rounded-xl px-3.5 py-2 text-xs font-medium text-stone-900 focus:outline-none focus:ring-1 focus:ring-purple-500 placeholder-stone-400"
                    />
                    <button
                      type="button"
                      disabled={isImporting}
                      onClick={handleAmazonImport}
                      className="bg-purple-900 text-white font-bold text-xs px-4 py-2 rounded-xl hover:bg-purple-950 disabled:bg-purple-300 transition-colors cursor-pointer shrink-0"
                    >
                      {isImporting ? 'Scanning...' : 'Auto-Fill'}
                    </button>
                  </div>
                  {importError && (
                    <p className="text-[11px] text-amber-900 font-bold bg-amber-50 border border-amber-200 rounded-lg p-2 flex items-center gap-1.5">
                      <span>⚠</span> {importError}
                    </p>
                  )}
                </div>
              )}

              {/* Category */}
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Category
                </label>
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500"
                >
                  {allCategories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                  <option value="Custom">+ Custom Category...</option>
                </select>
                {category === 'Custom' && (
                  <input
                    type="text"
                    value={customCategory}
                    onChange={e => setCustomCategory(e.target.value)}
                    placeholder="Enter custom category name..."
                    className="mt-2 w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2 text-xs font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500"
                    required
                  />
                )}
              </div>

              {/* Name */}
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Material Name / Colorway
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={e => {
                    const newName = e.target.value;
                    setName(newName);
                    if (!brand) {
                      const detected = inferBrand({ id: '', name: newName, category, unitCost: 0, stock: 0, unit });
                      if (detected) setBrand(detected);
                    }
                  }}
                  placeholder={category === 'Yarn' ? "e.g. Blush Pink Velvet Yarn" : "e.g. Gold D-Rings"}
                  required
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500"
                />
              </div>

              {/* BRAND AREA FOR PREMIUM PRICE SECTION */}
              <div className="bg-gradient-to-br from-amber-50/80 via-white to-amber-50/40 border border-amber-200/90 rounded-2xl p-4 space-y-3.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Sparkles size={15} className="text-amber-600" />
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-950">
                      Brand &amp; Premium Price Area
                    </span>
                  </div>
                  <span className="text-[10px] font-bold text-amber-800 bg-amber-100/90 px-2 py-0.5 rounded-full">
                    Customer Upgrade Tier
                  </span>
                </div>

                {/* Tier Quick Switcher */}
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                    Tier Selection
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPremiumSurcharge('0')}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                        parseFloat(premiumSurcharge || '0') <= 0
                          ? 'bg-purple-900 text-white border-purple-900 shadow-2xs'
                          : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      <span>{category === 'Yarn' ? '🧶' : '📦'} Basic Tier</span>
                      <span className="text-[10px] font-normal opacity-80">($0 Extra)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (parseFloat(premiumSurcharge || '0') <= 0) setPremiumSurcharge('10');
                      }}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                        parseFloat(premiumSurcharge || '0') > 0
                          ? 'bg-amber-900 text-white border-amber-900 shadow-2xs'
                          : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      <Sparkles size={12} className={parseFloat(premiumSurcharge || '0') > 0 ? 'text-amber-300' : 'text-amber-600'} />
                      <span>✨ Premium Tier</span>
                      <span className="text-[10px] font-normal opacity-80">(Surcharge)</span>
                    </button>
                  </div>
                </div>

                {/* Brand Name Input & Quick Select Chips */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-[11px] font-bold text-stone-700 uppercase tracking-wider">
                      Brand / Manufacturer Name
                    </label>
                    <button 
                      type="button"
                      onClick={() => setIsBrandManagerOpen(true)}
                      className="text-[10px] font-bold text-amber-700 hover:text-amber-900 flex items-center gap-1 cursor-pointer"
                    >
                      Manage Brands
                    </button>
                  </div>
                  <input
                    type="text"
                    value={brand}
                    onChange={e => setBrand(e.target.value)}
                    placeholder="e.g. Mooaske, Cheetah, Lion Brand..."
                    className="w-full bg-white border border-amber-200 rounded-xl px-3.5 py-2 text-sm font-semibold text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-500 shadow-2xs"
                  />
                  
                  {/* Quick Select Brand Chips */}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {KNOWN_BRANDS.filter(b => !deletedBrands.includes(b)).map(b => {
                      const isSelected = brand.toLowerCase() === b.toLowerCase();
                      return (
                        <button
                          key={b}
                          type="button"
                          onClick={() => {
                            setBrand(b);
                          }}
                          className={`text-[11px] px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer border ${
                            isSelected
                              ? 'bg-amber-900 text-white border-amber-900'
                              : 'bg-white text-stone-700 border-amber-200 hover:bg-amber-100/60'
                          }`}
                        >
                          {b}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Premium Price Surcharge / Retail Add-on Input */}
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Premium Surcharge / Retail Add-on Price ($)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-stone-400 font-bold text-xs">$</span>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={premiumSurcharge}
                      onChange={e => handleSurchargeChange(e.target.value)}
                      placeholder="0.00"
                      className="w-full pl-7 pr-3 py-2 bg-white border border-amber-200 rounded-xl text-sm font-bold text-amber-950 focus:outline-none focus:ring-1 focus:ring-amber-500 shadow-2xs"
                    />
                  </div>
                  <p className="text-[11px] text-stone-500 mt-1">
                    Directly connects to the retail add-on price and automatically transfers over to the customer ordering & purchasing pages ($0 = included).
                  </p>

                  {/* Quick Surcharge Presets */}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {[
                      { val: '0', label: '$0.00 (Basic/Included)' },
                      { val: '5', label: '+$5.00' },
                      { val: '10', label: '+$10.00 (Popular)' },
                      { val: '15', label: '+$15.00 (Luxury)' },
                      { val: '20', label: '+$20.00' },
                    ].map(p => (
                      <button
                        key={p.val}
                        type="button"
                        onClick={() => handleSurchargeChange(p.val)}
                        className={`text-[10px] px-2 py-0.8 rounded-md font-semibold transition-colors cursor-pointer border ${
                          (premiumSurcharge === p.val || (p.val === '0' && (!premiumSurcharge || premiumSurcharge === '0')))
                            ? 'bg-amber-800 text-white border-amber-800'
                            : 'bg-white text-amber-900 border-amber-200/80 hover:bg-amber-50'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Margin Calculation Preview */}
                {parseFloat(premiumSurcharge) > 0 && (
                  <div className="p-2.5 bg-amber-100/60 rounded-xl border border-amber-200 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 text-amber-900 font-semibold">
                      <TrendingUp size={14} className="text-amber-700" />
                      <span>Customer Price Add-on:</span>
                    </div>
                    <span className="font-bold text-amber-950">
                      +${parseFloat(premiumSurcharge).toFixed(2)} premium revenue
                    </span>
                  </div>
                )}
              </div>

              {/* Cost & Stock Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                    Unit Cost ($)
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={unitCost}
                    onChange={e => setUnitCost(e.target.value)}
                    placeholder="0.00"
                    required
                    className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                    Current Stock
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={stock}
                    onChange={e => setStock(e.target.value)}
                    placeholder="0"
                    required
                    className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500"
                  />
                </div>
              </div>

              {/* Unit & Low Stock Threshold */}
              <div className={`grid ${category === 'Yarn' || unit === 'skeins' ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2'} gap-3`}>
                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                    Unit of Measure
                  </label>
                  <select
                    value={UNIT_PRESETS.includes(unit) ? unit : 'other'}
                    onChange={e => {
                      if (e.target.value === 'other') setUnit('');
                      else setUnit(e.target.value);
                    }}
                    className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500"
                  >
                    {UNIT_PRESETS.map(u => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                    <option value="other">Custom...</option>
                  </select>
                  {!UNIT_PRESETS.includes(unit) && (
                    <input
                      type="text"
                      value={unit}
                      onChange={e => setUnit(e.target.value)}
                      placeholder="e.g. yards"
                      required
                      className="mt-2 w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2 text-xs font-medium text-stone-900"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                    Low Stock Alert At
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={lowStockThreshold}
                    onChange={e => setLowStockThreshold(e.target.value)}
                    className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500"
                  />
                </div>

                {(category === 'Yarn' || unit === 'skeins') && (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5" title="Amount of grams per skein for accurate recipe scaling">
                        Grams / Skein
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={gramsPerUnit}
                        onChange={e => setGramsPerUnit(e.target.value)}
                        placeholder="e.g. 400"
                        className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5" title="Yarn length per skein in meters">
                        Length (Meters)
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={lengthMeters}
                        onChange={e => setLengthMeters(e.target.value)}
                        placeholder="e.g. 114.3"
                        className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500"
                      />
                      {lengthMeters && !isNaN(parseFloat(lengthMeters)) && (
                        <div className="text-[10px] text-amber-800 font-bold mt-1">
                          &asymp; {Math.round(parseFloat(lengthMeters) * 1.09361)} yards
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Description / Notes */}
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Description / Notes
                </label>
                <textarea
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  rows={2}
                  placeholder={category === 'Ready-Made Bags' ? "Describe the completed bag..." : "Any additional notes..."}
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500 resize-none"
                />
              </div>

              {/* Yarn Classification (Only if category is Yarn) */}
              {category === 'Yarn' && (
                <div className="bg-purple-50/70 border border-purple-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <span>🧶</span>
                    <span className="text-xs font-bold uppercase tracking-wider text-purple-950">
                      Yarn Fiber Classification
                    </span>
                  </div>

                  <div>
                    <select
                      value={yarnType}
                      onChange={e => {
                        const val = e.target.value;
                        setYarnType(val);
                        if (premiumSurcharge === '' && YARN_TYPES[val]) {
                          setPremiumSurcharge(YARN_TYPES[val].defaultPremium.toString());
                        }
                      }}
                      className="w-full bg-white border border-purple-200 rounded-xl px-3 py-2 text-xs font-semibold text-stone-800 focus:outline-none focus:ring-1 focus:ring-purple-400"
                    >
                      {Object.keys(YARN_TYPES).map(t => (
                        <option key={t} value={t}>{t} (+${(YARN_TYPES[t]?.defaultPremium || 0).toFixed(2)})</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Vendor Link & Retail Surcharge */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                    Retail Add-on Price ($)
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={retailSurcharge}
                    onChange={e => handleSurchargeChange(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500"
                  />
                  <span className="text-[10px] text-stone-400 mt-1 block">Automatically linked with Premium Surcharge</span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5 flex justify-between items-center">
                    <span>Product / Amazon Link</span>
                    {link && (link.toLowerCase().includes('amazon') || link.toLowerCase().includes('amzn')) && (
                      <button
                        type="button"
                        onClick={() => {
                          setAmazonUrl(link);
                          // Trigger next tick to avoid state race
                          setTimeout(() => {
                            handleAmazonImport();
                            }, 50);
                        }}
                        disabled={isImporting}
                        className="text-[10px] bg-purple-100 hover:bg-purple-200 text-purple-900 border border-purple-200 px-2 py-0.5 rounded-md font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Sparkles size={11} className="text-purple-700 animate-pulse" />
                        <span>{isImporting ? 'Scanning...' : '✨ Auto-Fill Now'}</span>
                      </button>
                    )}
                  </label>
                  <input
                    type="url"
                    value={link}
                    onChange={e => {
                      setLink(e.target.value);
                      if (e.target.value.toLowerCase().includes('amazon') || e.target.value.toLowerCase().includes('amzn')) {
                        setAmazonUrl(e.target.value);
                      }
                    }}
                    placeholder="https://..."
                    className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500"
                  />
                  <span className="text-[10px] text-stone-400 mt-1 block">Vendor replenishment URL</span>
                </div>
              </div>

              {/* Yarn Color Swatch */}
              {(category === 'Yarn' || unit === 'skeins') && (
                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                    <span>Yarn Color Swatch</span>
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={imageUrl?.startsWith('#') ? imageUrl : '#d6d3d1'}
                      onChange={(e) => setImageUrl(e.target.value)}
                      className="w-10 h-10 rounded-lg cursor-pointer border-0 p-0"
                    />
                    <input
                      type="text"
                      placeholder="#HEXCODE"
                      value={imageUrl?.startsWith('#') ? imageUrl : ''}
                      onChange={(e) => setImageUrl(e.target.value)}
                      className="flex-1 bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-500"
                    />
                    {(imageUrl?.startsWith('#')) && (
                      <button
                        type="button"
                        onClick={() => setImageUrl('')}
                        className="text-[10px] bg-stone-200 hover:bg-stone-300 text-stone-700 px-2 py-1 rounded-md font-bold transition-colors cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <span className="text-[10px] text-stone-400 mt-1 block">Optional: Visual swatch color for this yarn. Overrides Amazon photo.</span>
                </div>
              )}

              {/* Image Upload for Yarn/Hardware */}
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                  <span>Authentic Photo</span>
                  {imageUrl && (
                    <button 
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="text-[10px] text-red-500 hover:text-red-700 underline font-semibold cursor-pointer"
                    >
                      Remove Photo
                    </button>
                  )}
                </label>
                {imageUrl ? (
                  <div className="relative w-full aspect-[4/2] bg-stone-100 rounded-xl overflow-hidden border border-stone-200">
                    <img src={imageUrl || undefined} alt="Preview" className="w-full h-full object-contain p-2" />
                  </div>
                ) : (
                  <div 
                    onClick={() => imageInputRef.current?.click()}
                    className="w-full h-24 border-2 border-dashed border-stone-300 rounded-xl flex flex-col items-center justify-center text-stone-500 cursor-pointer hover:bg-stone-50 hover:border-stone-400 transition-colors"
                  >
                    {isUploadingImage ? (
                      <div className="w-5 h-5 border-2 border-stone-300 border-t-stone-800 rounded-full animate-spin"></div>
                    ) : (
                      <>
                        <Camera size={20} className="mb-1 text-stone-400" />
                        <span className="text-xs font-medium">Upload Yarn / Item Photo</span>
                        <span className="text-[10px] text-stone-400">Click to browse (Auto-compress)</span>
                      </>
                    )}
                  </div>
                )}
                <input
                  type="file"
                  ref={imageInputRef}
                  onChange={handleImageFileChange}
                  accept="image/jpeg,image/png,image/webp,image/heic"
                  className="hidden"
                />
              </div>

              {/* Packaging Format (Pairs / Packs) */}
              <div className="bg-stone-50 border border-stone-200 p-3.5 rounded-2xl space-y-2">
                <div className="text-xs font-bold text-stone-800 uppercase tracking-wider">
                  Bulk Purchasing Format
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {[
                    { id: 'single', label: 'Single Unit' },
                    { id: 'pair', label: 'Pair (2 pcs)' },
                    { id: 'pack', label: 'Multi-Pack' },
                  ].map(fmt => (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => {
                        setPurchasePackageType(fmt.id as PurchasePackageType);
                        if (fmt.id === 'single') setPackageQuantity('1');
                        else if (fmt.id === 'pair') setPackageQuantity('2');
                        else if (packageQuantity === '1' || packageQuantity === '2') setPackageQuantity('10');
                      }}
                      className={`py-2 px-2 rounded-xl text-center font-semibold border transition-colors cursor-pointer ${
                        purchasePackageType === fmt.id
                          ? 'bg-stone-900 text-white border-stone-900 shadow-2xs'
                          : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>

                {purchasePackageType !== 'single' && (
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-600 mb-1">Package Price ($)</label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={packagePrice}
                        onChange={e => {
                          const val = e.target.value;
                          setPackagePrice(val);
                          const pPrice = parseFloat(val);
                          const pQty = parseFloat(packageQuantity) || (purchasePackageType === 'pair' ? 2 : 1);
                          if (!isNaN(pPrice) && pQty > 0) {
                            setUnitCost((pPrice / pQty).toFixed(5).replace(/\.?0+$/, ''));
                          
                        }
                        }}
                        placeholder="e.g. 14.99"
                        className="w-full bg-white border border-stone-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-600 mb-1">Qty per Pack</label>
                      <input
                        type="number"
                        step="any"
                        min="1"
                        value={packageQuantity}
                        onChange={e => {
                          const val = e.target.value;
                          setPackageQuantity(val);
                          const pQty = parseFloat(val);
                          const pPrice = parseFloat(packagePrice);
                          if (!isNaN(pPrice) && !isNaN(pQty) && pQty > 0) {
                            setUnitCost((pPrice / pQty).toFixed(5).replace(/\.?0+$/, ''));
                          
                        }
                          }}
                        placeholder="e.g. 10"
                        className="w-full bg-white border border-stone-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-stone-100">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold bg-stone-900 hover:bg-stone-800 text-white rounded-xl shadow-sm transition-colors cursor-pointer"
                >
                  {editingId ? 'Update Material' : 'Save Material'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Brands Modal */}
      {isBrandManagerOpen && (
        <div className="fixed inset-0 bg-stone-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn overflow-y-auto" onClick={() => { setIsBrandManagerOpen(false); setIsBrandTierModalOpen(false); setMaterialToDelete(null); setCategoryToDelete(null); }}>
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-stone-200 max-h-[90vh] overflow-y-auto my-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-serif font-bold text-stone-900">Manage Brands</h3>
              <button onClick={() => setIsBrandManagerOpen(false)} className="text-stone-400 hover:text-stone-700">
                <X size={18} />
              </button>
            </div>
            <p className="text-xs text-stone-500 mb-4">
              Delete brands you no longer use to remove them from dropdowns and filters. This will remove the brand association from any current materials.
            </p>
            <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
              {allBrands.length === 0 ? (
                <div className="text-center py-4 text-sm text-stone-400">No active brands found.</div>
              ) : (
                allBrands.map(b => (
                  <div key={b} className="flex items-center justify-between bg-stone-50 border border-stone-200 rounded-lg p-2.5">
                    <span className="text-sm font-semibold text-stone-800">{b}</span>
                    <button 
                      onClick={() => {
                        if (confirm(`Are you sure you want to delete "${b}"? It will be removed from all inventory items.`)) {
                          deleteBrand(b);
                        }
                      }}
                      className="text-red-500 hover:bg-red-50 p-1.5 rounded-md transition-colors"
                      title="Delete Brand"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>
            <div className="mt-5 pt-3 border-t border-stone-100 text-right">
              <button 
                onClick={() => setIsBrandManagerOpen(false)}
                className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs rounded-xl transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Batch Brand Premium Tier Manager Modal */}
      {isBrandTierModalOpen && (
        <div className="fixed inset-0 bg-stone-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn overflow-y-auto" onClick={() => { setIsBrandManagerOpen(false); setIsBrandTierModalOpen(false); setMaterialToDelete(null); setCategoryToDelete(null); }}>
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-stone-200 max-h-[90vh] overflow-y-auto my-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-amber-100 rounded-lg text-amber-900">
                  <Sparkles size={18} />
                </div>
                <div>
                  <h3 className="text-base font-serif font-bold text-stone-900">Set Brand Premium Surcharge</h3>
                  <p className="text-xs text-stone-500">Apply a unified premium price tier across all materials of a brand</p>
                </div>
              </div>
              <button 
                onClick={() => setIsBrandTierModalOpen(false)}
                className="text-stone-400 hover:text-stone-700 p-1.5 rounded-full hover:bg-stone-100"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleApplyBatchBrandPremium} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Select Brand
                </label>
                <select
                  value={targetBrandForTier}
                  onChange={e => setTargetBrandForTier(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                >
                  {allBrands.map(b => (
                    <option key={b} value={b}>{b} ({brandStats.get(b)?.count || 0} items)</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Premium Surcharge Amount ($)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-stone-400 font-bold text-sm">$</span>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={batchBrandPremiumValue}
                    onChange={e => setBatchBrandPremiumValue(e.target.value)}
                    placeholder="0.00"
                    required
                    className="w-full pl-8 pr-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-bold text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                  />
                </div>
                <div className="flex gap-2 mt-2">
                  {['0', '5', '10', '15', '20'].map(amt => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setBatchBrandPremiumValue(amt)}
                      className={`text-xs px-2.5 py-1 rounded-lg font-semibold border ${
                        batchBrandPremiumValue === amt 
                          ? 'bg-amber-900 text-white border-amber-900' 
                          : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      +${amt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200/80 text-xs text-amber-950 space-y-1">
                <div className="font-semibold flex items-center gap-1">
                  <Crown size={13} className="text-amber-700" />
                  <span>Summary of changes:</span>
                </div>
                <p className="text-[11px] leading-relaxed text-amber-900/90">
                  Every material belonging to <strong>{targetBrandForTier}</strong> will be set with a <strong>+${parseFloat(batchBrandPremiumValue || '0').toFixed(2)}</strong> premium price add-on in customer orders and cost sheets.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setIsBrandTierModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-amber-900 hover:bg-amber-950 rounded-xl shadow-sm transition-colors cursor-pointer"
                >
                  Apply to Brand
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 8. Delete Material Confirmation Modal */}
      {materialToDelete && (
        <div className="fixed inset-0 bg-stone-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn overflow-y-auto" onClick={() => { setIsBrandManagerOpen(false); setIsBrandTierModalOpen(false); setMaterialToDelete(null); setCategoryToDelete(null); }}>
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-stone-200 max-h-[90vh] overflow-y-auto my-auto" onClick={(e) => e.stopPropagation()}>
            <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
              <Trash2 size={22} />
            </div>
            <h3 className="text-lg font-serif font-bold text-stone-900 text-center">Delete Material?</h3>
            <p className="text-xs text-stone-500 text-center mt-1">
              Are you sure you want to remove <strong>"{materialToDelete.name}"</strong>?
            </p>

            <div className="flex items-center justify-center gap-3 mt-6">
              <button
                type="button"
                onClick={() => setMaterialToDelete(null)}
                className="px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteMaterial(materialToDelete.id);
                  setMaterialToDelete(null);
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl shadow-sm transition-colors cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 9. Delete Custom Category Modal */}
      {categoryToDelete && (
        <div className="fixed inset-0 bg-stone-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn overflow-y-auto" onClick={() => { setIsBrandManagerOpen(false); setIsBrandTierModalOpen(false); setMaterialToDelete(null); setCategoryToDelete(null); }}>
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-stone-200 max-h-[90vh] overflow-y-auto my-auto" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-serif font-bold text-stone-900">Delete Category "{categoryToDelete}"?</h3>
            <p className="text-xs text-stone-500 mt-1">
              Items currently assigned to this category will remain intact.
            </p>
            <div className="flex items-center justify-end gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => setCategoryToDelete(null)}
                className="px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteCustomCategory(categoryToDelete);
                  if (selectedCategoryFilter === categoryToDelete) setSelectedCategoryFilter('All');
                  setCategoryToDelete(null);
                }}
                className="px-4 py-1.5 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl shadow-sm cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      <ReadyMadeBagModal 
        isOpen={isReadyMadeModalOpen}
        onClose={() => { setIsReadyMadeModalOpen(false); setEditingId(null); }}
        onSaveSuccess={(name) => setSaveNotification(`✓ Saved Ready-Made Bag: "${name}"`)}
        editingMaterial={isReadyMadeModalOpen && editingId ? materials.find(m => m.id === editingId) : null}
      />

      {/* Floating Multi-Select Bulk Management Bar */}
      <BulkManagementBar 
        selectedIds={selectedMaterialIds}
        materials={materials}
        allCategories={allCategories}
        allBrands={allBrands}
        onClearSelection={handleClearSelection}
        onSelectAll={handleSelectAllVisible}
        onBulkUpdateCategory={handleBulkUpdateCategory}
        onBulkUpdateBrand={handleBulkUpdateBrand}
        onBulkUpdateThreshold={handleBulkUpdateThreshold}
        onBulkAdjustStock={handleBulkAdjustStock}
        onBulkDelete={handleBulkDelete}
        onOpenPrintLabels={() => setIsPrintLabelsModalOpen(true)}
      />

      {/* Project Yield & "Bags You Can Make Today" Modal */}
      <ProjectYieldCalculatorModal 
        materials={materials}
        recipes={recipes}
        isOpen={isYieldModalOpen}
        onClose={() => setIsYieldModalOpen(false)}
      />

      {/* Smart Restock & Reorder Drawer */}
      <RestockReorderDrawer 
        materials={materials}
        updateMaterial={updateMaterial}
        isOpen={isRestockDrawerOpen}
        onClose={() => setIsRestockDrawerOpen(false)}
      />

      {/* Capital & Inventory Valuation Analytics Modal */}
      <CapitalValuationAnalyticsModal 
        materials={materials}
        recipes={recipes}
        orders={orders}
        isOpen={isAnalyticsModalOpen}
        onClose={() => setIsAnalyticsModalOpen(false)}
        onSelectCategory={(cat) => {
          setSelectedCategoryFilter(cat);
          setIsAnalyticsModalOpen(false);
        }}
      />

      {/* Printable Bin & Shelf Labels Modal */}
      <PrintableBinLabelsModal 
        materials={materials}
        selectedIds={selectedMaterialIds.size > 0 ? selectedMaterialIds : undefined}
        isOpen={isPrintLabelsModalOpen}
        onClose={() => setIsPrintLabelsModalOpen(false)}
      />
    </div>
  );
}
