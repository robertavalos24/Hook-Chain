import { Material, Recipe, RecipeMaterial, YarnVariantRecipe } from '../types';
import { findMaterial } from '../store';

export interface YarnTypeInfo {
  name: string;
  defaultPremium: number;
  description: string;
  badgeColor: { bg: string; text: string; border: string };
}

export const YARN_TYPES: Record<string, YarnTypeInfo> = {
  'Standard Cotton / Acrylic': {
    name: 'Standard Cotton / Acrylic',
    defaultPremium: 0,
    description: 'Classic durable matte finish',
    badgeColor: { bg: 'bg-stone-100', text: 'text-stone-700', border: 'border-stone-200' }
  },
  'Cotton Tube': {
    name: 'Cotton Tube',
    defaultPremium: 0,
    description: 'Seamless cotton tube with plush inner core',
    badgeColor: { bg: 'bg-purple-100', text: 'text-purple-700', border: 'border-purple-200' }
  },
  'Chunky / Large Yarn': {
    name: 'Chunky / Large Yarn',
    defaultPremium: 0,
    description: 'Extra thick ribbon or chunky cord requiring fewer skeins',
    badgeColor: { bg: 'bg-amber-100', text: 'text-amber-700', border: 'border-amber-200' }
  },
  'Ribbon & Cord': {
    name: 'Ribbon & Cord',
    defaultPremium: 0,
    description: 'Structured tubular ribbon for sharp geometric lines',
    badgeColor: { bg: 'bg-teal-100', text: 'text-teal-700', border: 'border-teal-200' }
  },
  'Specialty / Novelty': {
    name: 'Specialty / Novelty',
    defaultPremium: 0,
    description: 'Limited edition seasonal or imported specialty yarn',
    badgeColor: { bg: 'bg-fuchsia-100', text: 'text-fuchsia-700', border: 'border-fuchsia-200' }
  }
};

export const KNOWN_BRANDS = [
  'Mooaske',
  'Cheetah',
  'Lion Brand',
  'Bernat',
  'Hobbii',
  'Premier',
  'Caron',
  'Lily Sugar \'n Cream',
  'Hook&Chain Studio'
];

export interface BrandPresetInfo {
  name: string;
  suggestedPremium: number;
  description: string;
  badge: { bg: string; text: string; border: string };
}

export const BRAND_PRESETS: Record<string, BrandPresetInfo> = {
  'Mooaske': {
    name: 'Mooaske',
    suggestedPremium: 0,
    description: 'Signature plush cotton tube & velvet cord',
    badge: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' }
  },
  'Cheetah': {
    name: 'Cheetah',
    suggestedPremium: 0,
    description: 'Ultra chunky ribbon yarn with high stitch definition',
    badge: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' }
  },
  'Lion Brand': {
    name: 'Lion Brand',
    suggestedPremium: 0,
    description: 'Versatile standard crafting acrylic/cotton',
    badge: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' }
  },
  'Bernat': {
    name: 'Bernat',
    suggestedPremium: 0,
    description: 'Cozy plush blanket & chenille yarns',
    badge: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' }
  },
  'Hobbii': {
    name: 'Hobbii',
    suggestedPremium: 0,
    description: 'Imported European luxury cotton & ribbon',
    badge: { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' }
  },
  'Hook&Chain Studio': {
    name: 'Hook&Chain Studio',
    suggestedPremium: 0,
    description: 'Custom curated atelier luxury materials & metalware',
    badge: { bg: 'bg-amber-100/70', text: 'text-amber-900', border: 'border-amber-300' }
  }
};

/**
 * Infers brand name from material name if not explicitly set.
 */
export function inferBrand(material?: Material | null): string | undefined {
  if (!material) return undefined;
  if (material.brand && material.brand.trim()) return material.brand.trim();

  const lower = (material.name || '').toLowerCase();
  for (const b of KNOWN_BRANDS) {
    if (lower.includes(b.toLowerCase())) {
      return b;
    }
  }
  return undefined;
}

/**
 * Returns the effective premium surcharge for a brand / material.
 * For raw materials and yarns, this directly represents the retail add-on price.
 */
export function getMaterialBrandPremium(material?: Material | null, allMaterials?: Material[]): number {
  if (!material) return 0;
  const isReadyMade = material.category === 'Ready-Made Bags' || 
                      material.unit === 'bags' || 
                      ['bag', 'strap', 'handle'].includes(material.retailType || '') ||
                      (material.name && material.name.toLowerCase().includes('ready-made'));

  // Ready made bags store their retail sale price in retailSurcharge ($80, $100 etc.).
  // This must NEVER be treated as a brand premium surcharge!
  // A ready-made bag only has a premium surcharge if its underlying yarn/materials are premium.
  if (isReadyMade) {
    if (typeof material.premiumSurcharge === 'number' && material.premiumSurcharge > 0) {
      return material.premiumSurcharge;
    }
    if (typeof material.brandPremium === 'number' && material.brandPremium > 0) {
      return material.brandPremium;
    }
    if (allMaterials && allMaterials.length > 0) {
      const desc = material.description || '';
      let yarnName = '';
      for (const line of desc.split('\n')) {
        if (line.startsWith('Color/Yarn: ')) {
          yarnName = line.replace('Color/Yarn: ', '').trim();
        }
      }
      if (!yarnName && material.name) {
        const parts = material.name.split(' - ');
        if (parts.length > 1) {
          yarnName = parts.slice(1).join(' - ').trim();
        }
      }
      if (yarnName) {
        const matchingYarn = allMaterials.find(m => 
          (m.category === 'Yarn' || m.unit === 'skeins') && 
          m.name.toLowerCase().includes(yarnName.toLowerCase())
        );
        if (matchingYarn) {
          return getMaterialBrandPremium(matchingYarn);
        }
      }
    }
    return 0;
  }

  // Priority for raw materials / yarns / add-ons:
  // 1. Explicit premiumSurcharge (if set, return it directly — including 0)
  if (typeof material.premiumSurcharge === 'number') {
    return Math.max(0, material.premiumSurcharge);
  }
  // 2. Explicit retailSurcharge (synced as retail add-on price)
  if (typeof material.retailSurcharge === 'number') {
    return Math.max(0, material.retailSurcharge);
  }
  // 3. Explicit brandPremium
  if (typeof material.brandPremium === 'number') {
    return Math.max(0, material.brandPremium);
  }

  return 0;
}

/**
 * Returns whether a material / yarn is in the Premium tier.
 * A material is only premium if it has a configured surcharge > 0.
 */
export function isPremiumYarn(material?: Material | null): boolean {
  if (!material) return false;
  return getMaterialBrandPremium(material) > 0;
}

/**
 * Returns 'premium' or 'basic' tier label for a yarn.
 */
export function getYarnTier(material?: Material | null): 'premium' | 'basic' {
  return isPremiumYarn(material) ? 'premium' : 'basic';
}

/**
 * Gross Margin % = (Price - COGS) / Price
 * For 70% Gross Margin Target: (Price - COGS) / Price = 0.70  =>  Price = COGS / (1 - 0.70) = COGS / 0.30
 */
export function calculate70PercentMarginPrice(cogs: number): number {
  if (!cogs || cogs <= 0) return 0;
  return parseFloat((cogs / 0.30).toFixed(2));
}

/**
 * Calculates the gross profit margin percentage.
 */
export function calculateMarginPercent(price: number, cogs: number): number {
  if (!price || price <= 0) return 0;
  const margin = ((price - cogs) / price) * 100;
  return isNaN(margin) ? 0 : parseFloat(margin.toFixed(1));
}

/**
 * Detects the yarn type for a material if not explicitly set.
 */
export function inferYarnType(material?: Material | null): string {
  if (!material) return 'Standard Cotton / Acrylic';
  if (material.yarnType && YARN_TYPES[material.yarnType]) {
    return material.yarnType;
  }
  
  const lower = material.name.toLowerCase();
  if (lower.includes('cheetah') || lower.includes('large') || lower.includes('chunky') || lower.includes('thick')) {
    return 'Chunky / Large Yarn';
  }
  if (lower.includes('mooaske') || lower.includes('cotton tube')) {
    return 'Cotton Tube';
  }
  if (lower.includes('ribbon') || lower.includes('cord') || lower.includes('t-shirt') || lower.includes('cone')) {
    return 'Ribbon & Cord';
  }
  if (lower.includes('novelty') || lower.includes('sequin') || lower.includes('velvet') || lower.includes('specialty')) {
    return 'Specialty / Novelty';
  }
  return 'Standard Cotton / Acrylic';
}

/**
 * Finds matching yarn variant recipe for a given yarn or colorway name in a recipe
 */
export function getMatchingYarnVariant(
  recipe?: Recipe | null, 
  yarnOrColorName?: string | Material | null
): YarnVariantRecipe | undefined {
  if (!recipe?.yarnVariants || recipe.yarnVariants.length === 0) return undefined;
  if (!yarnOrColorName) return recipe.yarnVariants[0];

  const searchStr = (typeof yarnOrColorName === 'string' ? yarnOrColorName : yarnOrColorName.name || '').toLowerCase();

  // 1. Direct colorway filter match
  const byColor = recipe.yarnVariants.find(v => 
    v.colorwayFilter?.some(c => c.toLowerCase() === searchStr || searchStr.includes(c.toLowerCase()))
  );
  if (byColor) return byColor;

  // 2. Keyword match (e.g. Cheetah vs Mooaske / Single vs Double / Sequins)
  if (searchStr.includes('sequin') || searchStr.includes('sparkle') || searchStr.includes('shimmer') || searchStr.includes('metallic')) {
    const sequinVar = recipe.yarnVariants.find(v => 
      v.name.toLowerCase().includes('sequin') || 
      v.brandOrType?.toLowerCase().includes('sequin')
    );
    if (sequinVar) return sequinVar;
  }

  if (searchStr.includes('double') || searchStr.includes('4 skein') || searchStr.includes('premium')) {
    const doubleVar = recipe.yarnVariants.find(v => 
      v.name.toLowerCase().includes('double') || 
      v.brandOrType?.toLowerCase().includes('double')
    );
    if (doubleVar) return doubleVar;
  }

  if (searchStr.includes('single') || searchStr.includes('2 skein') || searchStr.includes('strand')) {
    const singleVar = recipe.yarnVariants.find(v => 
      v.name.toLowerCase().includes('single') || 
      v.brandOrType?.toLowerCase().includes('single')
    );
    if (singleVar) return singleVar;
  }

  if (searchStr.includes('cheetah') || searchStr.includes('leopard') || searchStr.includes('lepard') || searchStr.includes('large') || searchStr.includes('ribbon') || searchStr.includes('800g') || searchStr.includes('400g')) {
    const cheetahVar = recipe.yarnVariants.find(v => 
      v.name.toLowerCase().includes('cheetah') || 
      v.name.toLowerCase().includes('leopard') || 
      v.name.toLowerCase().includes('lepard') || 
      v.name.toLowerCase().includes('large') || 
      v.brandOrType?.toLowerCase().includes('cheetah') ||
      v.brandOrType?.toLowerCase().includes('leopard') ||
      v.brandOrType?.toLowerCase().includes('lepard')
    );
    if (cheetahVar) return cheetahVar;
  }

  if (searchStr.includes('mooaske') || searchStr.includes('cotton') || searchStr.includes('beige') || searchStr.includes('denim') || searchStr.includes('blue') || searchStr.includes('purple')) {
    const mooaskeVar = recipe.yarnVariants.find(v => 
      v.name.toLowerCase().includes('mooaske') || 
      v.name.toLowerCase().includes('standard') || 
      v.name.toLowerCase().includes('single') ||
      v.brandOrType?.toLowerCase().includes('mooaske')
    );
    if (mooaskeVar) return mooaskeVar;
  }

  // 3. Fallback to name/brand partial match
  const byName = recipe.yarnVariants.find(v => 
    v.name.toLowerCase().includes(searchStr) || 
    (v.brandOrType && searchStr.includes(v.brandOrType.toLowerCase()))
  );
  if (byName) return byName;

  return recipe.yarnVariants[0];
}

/**
 * Returns the effective premium surcharge for a yarn material (default 0).
 */
export function getYarnMaterialPremium(material?: Material | null): number {
  if (!material) return 0;
  if (typeof material.premiumSurcharge === 'number') {
    return material.premiumSurcharge;
  }
  return 0;
}

export interface RecipePricingAnalysis {
  baseRetailPrice: number;
  baseCogs: number;
  baseMarginPercent: number;
  minPriceFor70Margin: number;
  isBaseAbove70Margin: boolean;
  totalYarnQuantity: number;
  hardwareCogs: number;
  
  // Selected Yarn / Variant Specifics
  selectedVariant?: YarnVariantRecipe;
  selectedYarnType: string;
  selectedYarnCogs: number;
  selectedYarnPremium: number;
  calculatedRetailPrice: number;
  calculatedMarginPercent: number;
  grossMarginPercentage: number;
  is70MarginGuaranteed: boolean;
  isAbove70PercentMargin: boolean;
  premiumExplanation: string;
}

/**
 * Calculates pricing for a recipe with an optional chosen yarn material or variant.
 * Respects variant skein counts (e.g. 4 skeins for Mooaske vs 2 skeins for Cheetah)
 * and variant retail prices (e.g. $70 for Chelsea Single vs $110 for Chelsea Double).
 */
export function analyzeRecipePricing(
  recipe: Recipe,
  arg2?: Material | Material[] | YarnVariantRecipe | string | null,
  arg3?: Material[] | Material | null,
  explicitVariant?: YarnVariantRecipe | null
): RecipePricingAnalysis {
  let materials: Material[] = [];
  let selectedYarn: Material | null = null;
  let chosenVariant: YarnVariantRecipe | undefined = explicitVariant || undefined;

  if (Array.isArray(arg2)) {
    materials = arg2;
    if (arg3 && !Array.isArray(arg3)) {
      selectedYarn = arg3 as Material;
    }
  } else if (arg2 && typeof arg2 === 'object' && 'yarnQuantity' in arg2) {
    chosenVariant = arg2 as YarnVariantRecipe;
    if (Array.isArray(arg3)) {
      materials = arg3;
    }
  } else if (typeof arg2 === 'string') {
    if (Array.isArray(arg3)) {
      materials = arg3;
      selectedYarn = findMaterial(materials, arg2) || null;
    }
  } else {
    selectedYarn = (arg2 as Material) || null;
    if (Array.isArray(arg3)) {
      materials = arg3;
    }
  }

  // If no explicit variant passed, see if recipe has a variant matching the chosen yarn
  if (!chosenVariant && recipe?.yarnVariants && recipe.yarnVariants.length > 0) {
    chosenVariant = getMatchingYarnVariant(recipe, selectedYarn);
  }

  const recipeMats = Array.isArray(recipe?.materials) ? recipe.materials : [];

  // If selectedYarn is not explicitly provided, find the primary yarn from the recipe materials
  let resolvedYarn = selectedYarn;
  if (!resolvedYarn && recipeMats.length > 0) {
    const primaryYarn = recipeMats.find(rm => {
      const mat = findMaterial(materials, rm.materialId);
      return mat ? (mat.category === 'Yarn' || mat.unit === 'skeins') : (rm.roleName?.toLowerCase().includes('yarn') ?? true);
    });
    if (primaryYarn) {
      resolvedYarn = findMaterial(materials, primaryYarn.materialId);
    }
  }

  // Separate yarn vs hardware/non-yarn materials
  let defaultYarnQty = 0;
  let baselineYarnCogs = 0;
  let hardwareCogs = 0;

  recipeMats.forEach(rm => {
    const mat = findMaterial(materials, rm.materialId);
    const isYarn = mat 
      ? (mat.category === 'Yarn' || mat.unit === 'skeins' || mat.name.toLowerCase().includes('yarn') || mat.name.toLowerCase().includes('mooaske')) 
      : (rm.roleName?.toLowerCase().includes('yarn') ?? true);

    const qty = rm.quantity || 0;
    const unitCost = mat?.unitCost || 0;

    if (isYarn) {
      defaultYarnQty += qty;
      baselineYarnCogs += unitCost * qty;
    } else {
      hardwareCogs += unitCost * qty;
    }
  });

  if (defaultYarnQty === 0) {
    defaultYarnQty = 1.5;
  }

  // Active Yarn Quantity is determined by the chosen variant or default
  let activeYarnQty = chosenVariant ? chosenVariant.yarnQuantity : defaultYarnQty;
  
  if (resolvedYarn) {
    const n = (resolvedYarn.name || '').toLowerCase();
    const gramsPerSkein = resolvedYarn.gramsPerUnit || (resolvedYarn.gramsPerUnit === 400 || n.includes('400g') || n.includes('400 grams') || n.includes('burgandy') || n.includes('burgundy') ? 400 : (n.includes('leopard') ? 800 : (n.includes('moosake') || n.includes('mooaske') ? 200 : 200)));
    
    // Instead of overriding based on bag name, just scale original quantity by the new skein size if needed
    // Assuming defaultYarnQty is based on a standard 400g skein internally, or just relying on what's configured.
    // For now, we trust the configured activeYarnQty. 
  }

  const baseRetailPrice = typeof recipe?.retailPrice === 'number' 
    ? recipe.retailPrice 
    : (parseFloat(String(recipe?.retailPrice)) || 0);

  // Variant Retail Price (exact price set on variant or recipe)
  const variantRetailPrice = chosenVariant?.retailPrice ?? baseRetailPrice;

  // Compute yarn unit cost & total COGS
  const yarnUnitCost = resolvedYarn?.unitCost || (defaultYarnQty > 0 ? (baselineYarnCogs / defaultYarnQty) : 4.5);
  const activeYarnCogs = yarnUnitCost * activeYarnQty;
  const totalCogs = activeYarnCogs + hardwareCogs;
  const minPriceFor70Margin = calculate70PercentMarginPrice(totalCogs);

  // Compute total premium surcharge across all selected materials
  let totalPremium = 0;
  if (resolvedYarn) {
    totalPremium += getYarnMaterialPremium(resolvedYarn);
  }
  recipeMats.forEach(rm => {
    const mat = findMaterial(materials, rm.materialId);
    if (mat && !mat.category?.includes('Yarn')) { // Don't double count yarn if resolvedYarn is used
      totalPremium += getYarnMaterialPremium(mat);
    }
  });

  // Exact retail price: honor variant / recipe price directly, then add any material-specific premiums
  let calculatedRetailPrice = variantRetailPrice > 0 
    ? variantRetailPrice 
    : (baseRetailPrice > 0 ? baseRetailPrice : minPriceFor70Margin);
    
  calculatedRetailPrice += totalPremium;

  const calculatedMarginPercent = calculateMarginPercent(calculatedRetailPrice, totalCogs);
  const is70MarginGuaranteed = calculatedMarginPercent >= 70.0;
  const selectedYarnType = resolvedYarn ? inferYarnType(resolvedYarn) : (chosenVariant?.brandOrType || 'Standard');

  return {
    baseRetailPrice,
    baseCogs: baselineYarnCogs + hardwareCogs,
    baseMarginPercent: calculateMarginPercent(baseRetailPrice, baselineYarnCogs + hardwareCogs),
    minPriceFor70Margin,
    isBaseAbove70Margin: baseRetailPrice >= minPriceFor70Margin,
    totalYarnQuantity: activeYarnQty,
    hardwareCogs,
    selectedVariant: chosenVariant,
    selectedYarnType,
    selectedYarnCogs: totalCogs,
    selectedYarnPremium: totalPremium,
    calculatedRetailPrice,
    calculatedMarginPercent,
    grossMarginPercentage: calculatedMarginPercent,
    is70MarginGuaranteed,
    isAbove70PercentMargin: is70MarginGuaranteed,
    premiumExplanation: chosenVariant ? `${chosenVariant.name} (${activeYarnQty} skeins) + $${totalPremium} Material Premiums` : `${activeYarnQty} skeins required + $${totalPremium} Material Premiums`
  };
}

/**
 * Resolves the retail sale price of a Ready-Made Bag.
 * If retailSurcharge is provided (> 0), that is the designated retail sale price.
 * Otherwise falls back to unitCost or matched recipe's retailPrice.
 */
export function getReadyMadeBagRetailPrice(bag?: Material | null, recipes?: Recipe[]): number {
  if (!bag) return 0;
  let surcharge = 0;
  if (typeof bag.retailSurcharge === 'number') {
    surcharge = isNaN(bag.retailSurcharge) ? 0 : bag.retailSurcharge;
  } else if (typeof bag.retailSurcharge === 'string') {
    surcharge = parseFloat(String(bag.retailSurcharge).replace(/[^0-9.-]+/g, '')) || 0;
  }
  if (surcharge > 0) {
    return surcharge;
  }
  if (recipes && recipes.length > 0) {
    const desc = bag.description || '';
    const baseLine = desc.split('\n').find(l => l.startsWith('Base Bag: '));
    const baseRecipeName = baseLine ? baseLine.replace('Base Bag: ', '').trim() : '';
    
    let matched = recipes.find(r => r.name.toLowerCase() === baseRecipeName.toLowerCase());
    if (!matched && bag.name) {
      const firstPart = bag.name.split(' - ')[0]?.trim();
      matched = recipes.find(r => r.name.toLowerCase() === firstPart.toLowerCase() || bag.name.toLowerCase().startsWith(r.name.toLowerCase()));
    }
    if (matched) {
      const recPrice = typeof matched.retailPrice === 'number' ? matched.retailPrice : (parseFloat(String(matched.retailPrice).replace(/[^0-9.-]+/g, '')) || 0);
      if (recPrice > 0) return recPrice;
    }
  }
  const rawCost = bag.unitCost;
  if (typeof rawCost === 'number') return isNaN(rawCost) ? 0 : rawCost;
  if (typeof rawCost === 'string') return parseFloat(String(rawCost).replace(/[^0-9.-]+/g, '')) || 0;
  return 0;
}

/**
 * Calculates the total materials cost (COGS) for a Ready-Made Bag.
 * Takes full account of base hardware materials, yarn skeins & unit cost, and additions.
 */
export function calculateReadyMadeBagCogs(
  bag?: Material | null,
  recipes: Recipe[] = [],
  materials: Material[] = []
): number {
  if (!bag) return 0;

  // If unitCost is explicitly set (> 0) and bag has a separate retail price (retailSurcharge > 0),
  // unitCost is already the saved material COGS.
  if (typeof bag.unitCost === 'number' && bag.unitCost > 0 && typeof bag.retailSurcharge === 'number' && bag.retailSurcharge > 0 && bag.unitCost !== bag.retailSurcharge) {
    return parseFloat(bag.unitCost.toFixed(2));
  }

  // Parse description or bag name for recipe, yarn, additions
  const desc = bag.description || '';
  const lines = desc.split('\n');
  let baseRecipeName = '';
  let yarnName = '';
  let additionsStr = '';

  for (const line of lines) {
    if (line.startsWith('Base Bag: ')) {
      baseRecipeName = line.replace('Base Bag: ', '').trim();
    } else if (line.startsWith('Color/Yarn: ')) {
      yarnName = line.replace('Color/Yarn: ', '').trim();
    } else if (line.startsWith('Additions: ')) {
      additionsStr = line.replace('Additions: ', '').trim();
    }
  }

  // If not in description, infer from bag name (e.g. "The Chelsea - Denim Blue")
  if (!baseRecipeName && bag.name) {
    const parts = bag.name.split(' - ');
    const possibleName = parts[0]?.trim();
    const recipeFound = recipes.find(r => r.name.toLowerCase() === possibleName.toLowerCase() || bag.name.toLowerCase().startsWith(r.name.toLowerCase()));
    if (recipeFound) {
      baseRecipeName = recipeFound.name;
    }
    if (!yarnName && parts.length > 1) {
      yarnName = parts.slice(1).join(' - ').trim();
    }
  }

  const recipe = recipes.find(r => r.name.toLowerCase() === baseRecipeName.toLowerCase()) || 
                 recipes.find(r => bag.name && bag.name.toLowerCase().includes(r.name.toLowerCase()));

  if (!recipe) {
    // If unitCost is present, return it; otherwise default to 0
    return typeof bag.unitCost === 'number' && bag.unitCost > 0 ? bag.unitCost : 0;
  }

  // Find yarn material
  const yarnMat = yarnName 
    ? materials.find(m => (m.category === 'Yarn' || m.unit === 'skeins') && m.name.toLowerCase().includes(yarnName.toLowerCase()))
    : undefined;

  const analysis = analyzeRecipePricing(recipe, yarnMat, materials);
  let totalCogs = analysis.selectedYarnCogs;

  // Add custom additions cost if any
  if (additionsStr) {
    const items = additionsStr.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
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
}

export interface ReadyMadeBagFinancials {
  retailPrice: number;
  cogs: number;
  profit: number;
  marginPct: number;
  is70Margin: boolean;
  minPriceFor70Margin: number;
}

/**
 * Returns full pricing, material cost (COGS), profit, and margin data for any Ready-Made Bag.
 */
export function getReadyMadeBagFinancials(
  bag?: Material | null,
  recipes: Recipe[] = [],
  materials: Material[] = []
): ReadyMadeBagFinancials {
  const retailPrice = getReadyMadeBagRetailPrice(bag, recipes);
  const cogs = calculateReadyMadeBagCogs(bag, recipes, materials);
  const profit = retailPrice - cogs;
  const marginPct = calculateMarginPercent(retailPrice, cogs);
  const is70Margin = marginPct >= 70.0;
  const minPriceFor70Margin = calculate70PercentMarginPrice(cogs);

  return {
    retailPrice,
    cogs,
    profit,
    marginPct,
    is70Margin,
    minPriceFor70Margin
  };
}

