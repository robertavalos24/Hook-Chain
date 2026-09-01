import { Recipe, Material } from '../types';
import { getReadyMadeBagPhoto, saveReadyMadeBagPhoto, cleanImageUrl } from './bagPhotoRegistry';
import { getYarnColorSwatch, cleanCustomerColorName } from './imageUtils';
import { getMaterialColorSwatch } from './colorSwatchHelper';
import { isPremiumYarn } from './pricing';
import {
  CHELSEA_PHOTO_BEIGE,
  CHELSEA_MINI_PHOTO_BEIGE,
  CHELSEA_DOUBLE_PHOTO_BEIGE,
  SAM_CLUTCH_PHOTO_HANDLE_BEIGE,
  CLUTCH_PHOTO_NO_HANDLE,
  CLUTCH_PHOTO_SEQUINS,
  CLUTCH_PHOTO_NO_HANDLE_SEQUINS,
  CLUTCH_PHOTO_FRINGE
} from './clutchVisuals';

export interface ResolvedBagPhoto {
  imageUrl: string;
  isCustom: boolean;
  filterClass: string;
  baseRecipeName?: string;
  colorName?: string;
  label: string;
}

export interface ReadyMadeBagColorInfo {
  colorName: string;
  displayName: string;
  hasColor: boolean;
  swatch: {
    bg: string;
    border?: string;
    isPattern?: boolean;
    isLight?: boolean;
    hex?: string;
  };
  matchedYarn?: Material;
  isPremium?: boolean;
}

/**
 * Common color keywords for pattern matching
 */
const COMMON_COLORS = [
  'burgundy', 'wine', 'maroon', 'cherry', 'ruby', 'crimson', 'red', 'brick', 'bordeaux',
  'sage green', 'sage', 'olive green', 'olive', 'forest green', 'forest', 'emerald', 'mint', 'eucalyptus', 'moss', 'seafoam', 'green',
  'dusty rose', 'blush pink', 'blush', 'baby pink', 'dusty pink', 'rose', 'pink', 'coral', 'salmon', 'peach', 'mauve', 'magenta',
  'beige', 'cream', 'oatmeal', 'sand', 'tan', 'camel', 'taupe', 'ecru', 'ivory', 'linen', 'vanilla', 'khaki',
  'navy blue', 'navy', 'royal blue', 'sky blue', 'baby blue', 'dusty blue', 'slate blue', 'denim', 'cobalt', 'teal', 'cyan', 'aqua', 'blue', 'ocean',
  'black', 'charcoal', 'onyx', 'midnight', 'white', 'off white', 'snow', 'silver', 'grey', 'gray', 'slate', 'ash',
  'mustard yellow', 'mustard', 'lemon', 'gold', 'light gold', 'yellow', 'orange', 'rust', 'terracotta', 'caramel', 'copper', 'amber',
  'lavender', 'lilac', 'violet', 'purple', 'plum', 'amethyst', 'orchid',
  'chocolate', 'coffee', 'mocha', 'brown', 'chestnut', 'cinnamon'
];

/**
 * Parses bag metadata (Base Bag, Color/Yarn, Additions) from bag description, name, or materials
 */
export function parseBagDetails(
  bag: { name?: string; description?: string; usedMaterials?: any[] },
  materials: Material[] = []
): {
  baseName: string;
  colorName: string;
  additions: string;
} {
  let baseName = '';
  let colorName = '';
  let additions = '';

  // 1. Try parsing structured description
  if (bag.description) {
    const lines = bag.description.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('Base Bag:')) {
        baseName = trimmed.replace('Base Bag:', '').trim();
      } else if (trimmed.startsWith('Color/Yarn:') || trimmed.startsWith('Color:') || trimmed.startsWith('Yarn:') || trimmed.startsWith('Colorway:')) {
        colorName = trimmed.replace(/^(Color\/Yarn:|Color:|Yarn:|Colorway:)/, '').trim();
      } else if (trimmed.startsWith('Additions:')) {
        additions = trimmed.replace('Additions:', '').trim();
      }
    }
  }

  // 2. Check usedMaterials if available
  if (!colorName && bag.usedMaterials && Array.isArray(bag.usedMaterials)) {
    const yarnItem = bag.usedMaterials.find(it => it.category === 'Yarn' || it.isYarn || it.unit === 'skeins');
    if (yarnItem && yarnItem.name) {
      colorName = yarnItem.name.replace(/yarn/i, '').trim();
    }
  }

  // 3. Fall back to parsing title: e.g. "Sam Clutch - Burgundy" or "Chelsea Mini (Burgundy)"
  if (!baseName || !colorName) {
    const rawName = bag.name || '';
    if (rawName.includes(' - ')) {
      const parts = rawName.split(' - ');
      if (!baseName) baseName = parts[0].trim();
      if (!colorName && parts[1]) colorName = parts.slice(1).join(' - ').replace(/yarn/i, '').trim();
    } else if (rawName.includes('(') && rawName.includes(')')) {
      const match = rawName.match(/^(.*?)\s*\((.*?)\)$/);
      if (match) {
        if (!baseName) baseName = match[1].trim();
        if (!colorName) colorName = match[2].replace(/yarn/i, '').trim();
      }
    } else if (!baseName) {
      baseName = rawName.trim();
    }
  }

  // 4. Try matching against available yarn materials in inventory
  if (!colorName && materials.length > 0) {
    const bagText = `${bag.name || ''} ${bag.description || ''}`.toLowerCase();
    const yarns = materials.filter(m => m.category === 'Yarn' || m.unit === 'skeins');
    for (const y of yarns) {
      const cleanYarn = cleanCustomerColorName(y.name).toLowerCase();
      if (cleanYarn && cleanYarn.length > 2 && bagText.includes(cleanYarn)) {
        colorName = cleanCustomerColorName(y.name);
        break;
      }
    }
  }

  // 5. Try matching against known common colors dictionary
  if (!colorName) {
    const bagText = `${bag.name || ''} ${bag.description || ''}`.toLowerCase();
    for (const col of COMMON_COLORS) {
      const regex = new RegExp(`\\b${col}\\b`, 'i');
      if (regex.test(bagText)) {
        colorName = col.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        break;
      }
    }
  }

  return { baseName, colorName: cleanCustomerColorName(colorName), additions };
}

/**
 * Returns comprehensive colorway and visual swatch info for any Ready-Made Bag
 */
export function resolveReadyMadeBagColor(
  bag?: Partial<Material> | { name?: string; description?: string; colorHex?: string; imageUrl?: string; usedMaterials?: any[] } | null,
  materials: Material[] = []
): ReadyMadeBagColorInfo {
  if (!bag) {
    const defaultSwatch = getYarnColorSwatch('Beige');
    return {
      colorName: 'Beige',
      displayName: 'Standard Beige',
      hasColor: false,
      swatch: defaultSwatch,
    };
  }

  const { colorName } = parseBagDetails(bag, materials);
  const cleanName = cleanCustomerColorName(colorName);
  
  // Find matching yarn material in inventory if any
  let matchedYarn: Material | undefined = undefined;
  if (materials.length > 0) {
    const yarns = materials.filter(m => m.category === 'Yarn' || m.unit === 'skeins');
    if (cleanName && cleanName !== 'Standard') {
      matchedYarn = yarns.find(y => 
        cleanCustomerColorName(y.name).toLowerCase() === cleanName.toLowerCase() ||
        y.name.toLowerCase().includes(cleanName.toLowerCase())
      );
    }
    if (!matchedYarn && bag.name) {
      matchedYarn = yarns.find(y => 
        bag.name!.toLowerCase().includes(cleanCustomerColorName(y.name).toLowerCase())
      );
    }
  }

  // Determine explicit color hex if any
  const explicitHex = (bag as any).colorHex || (matchedYarn?.colorHex);
  let swatch: any = explicitHex ? { bg: explicitHex, hex: explicitHex } : (matchedYarn ? getMaterialColorSwatch(matchedYarn) : null);
  
  if (!swatch) {
    swatch = getYarnColorSwatch(cleanName !== 'Standard' ? cleanName : (bag.name || ''));
  }

  const hasColor = Boolean(cleanName && cleanName !== 'Standard' && cleanName.toLowerCase() !== (bag.name || '').toLowerCase());
  const displayName = hasColor ? cleanName : (cleanName !== 'Standard' ? cleanName : 'As Shown');
  const isPremium = matchedYarn ? isPremiumYarn(matchedYarn) : false;

  return {
    colorName: cleanName !== 'Standard' ? cleanName : displayName,
    displayName,
    hasColor,
    swatch: {
      bg: (swatch as any).bg || (swatch as any).hex || '#D8C3A5',
      border: (swatch as any).border || '#C2AC8F',
      isPattern: (swatch as any).isPattern,
      isLight: (swatch as any).isLight,
      hex: (swatch as any).hex || (swatch as any).bg
    },
    matchedYarn,
    isPremium
  };
}

/**
 * Intelligently resolves the authentic product photograph or catalog colorway photo for any ready-made bag
 */
export function resolveReadyMadeBagPhoto(
  bag: Partial<Material> | { name?: string; description?: string; imageUrl?: string; category?: string },
  recipes: Recipe[] = [],
  materials: Material[] = []
): ResolvedBagPhoto {
  const { baseName, colorName, additions } = parseBagDetails(bag);
  const bagId = (bag as any).id;
  const bagName = bag.name || baseName;

  // 1. Direct authentic uploaded photo on bag object
  if (bag.imageUrl && typeof bag.imageUrl === 'string' && bag.imageUrl.trim() !== '') {
    const directClean = cleanImageUrl(bag.imageUrl);
    if (directClean) {
      if (directClean.startsWith('data:') || directClean.startsWith('blob:')) {
        if (bagId || bagName) {
          saveReadyMadeBagPhoto(bagId || '', bagName || '', directClean);
        }
      }
      return {
        imageUrl: directClean,
        isCustom: true,
        filterClass: '',
        baseRecipeName: baseName,
        colorName: colorName,
        label: bag.name || 'Ready-Made Bag'
      };
    }
  }

  // 2. Check if there is a stored user-uploaded photo for this ready-made bag in registry
  const storedUserPhoto = getReadyMadeBagPhoto(bagId, bagName);
  if (storedUserPhoto) {
    const cleanStored = cleanImageUrl(storedUserPhoto);
    if (cleanStored) {
      return {
        imageUrl: cleanStored,
        isCustom: true,
        filterClass: '',
        baseRecipeName: baseName,
        colorName: colorName,
        label: bag.name || 'Ready-Made Bag'
      };
    }
  }

  // 3. If there is a recipe with an authentic user-uploaded image, use that
  let matchedRecipe: Recipe | undefined = undefined;
  if (baseName) {
    matchedRecipe = recipes.find(r => r.name.toLowerCase() === baseName.toLowerCase());
  }
  if (!matchedRecipe && bagName) {
    matchedRecipe = recipes.find(r => bagName.toLowerCase().includes(r.name.toLowerCase()));
  }

  if (matchedRecipe && matchedRecipe.imageUrl && matchedRecipe.imageUrl.trim() !== '') {
    const cleanRecipeImg = cleanImageUrl(matchedRecipe.imageUrl);
    if (cleanRecipeImg) {
      return {
        imageUrl: cleanRecipeImg,
        isCustom: false,
        filterClass: '',
        baseRecipeName: matchedRecipe.name,
        colorName,
        label: bag.name || matchedRecipe.name
      };
    }
  }

  // 4. Check if we have a default studio catalog photo based on the model name
  const nameLower = (bag.name || baseName || '').toLowerCase();
  let defaultCatalogPhoto = '';
  if (nameLower.includes('chelsea')) {
    if (nameLower.includes('double')) defaultCatalogPhoto = CHELSEA_DOUBLE_PHOTO_BEIGE;
    else if (nameLower.includes('mini')) defaultCatalogPhoto = CHELSEA_MINI_PHOTO_BEIGE;
    else defaultCatalogPhoto = CHELSEA_PHOTO_BEIGE;
  } else if (nameLower.includes('clutch') || nameLower.includes('sam')) {
    if (nameLower.includes('no handle') || nameLower.includes('pouch')) {
      if (nameLower.includes('sequin')) defaultCatalogPhoto = CLUTCH_PHOTO_NO_HANDLE_SEQUINS;
      else if (nameLower.includes('fringe')) defaultCatalogPhoto = CLUTCH_PHOTO_FRINGE;
      else defaultCatalogPhoto = CLUTCH_PHOTO_NO_HANDLE;
    } else {
      if (nameLower.includes('sequin')) defaultCatalogPhoto = CLUTCH_PHOTO_SEQUINS;
      else if (nameLower.includes('fringe')) defaultCatalogPhoto = CLUTCH_PHOTO_FRINGE;
      else defaultCatalogPhoto = SAM_CLUTCH_PHOTO_HANDLE_BEIGE;
    }
  }

  if (defaultCatalogPhoto) {
    return {
      imageUrl: defaultCatalogPhoto,
      isCustom: false,
      filterClass: '',
      baseRecipeName: baseName || matchedRecipe?.name,
      colorName,
      label: bag.name || 'Ready-Made Bag'
    };
  }

  return {
    imageUrl: '',
    isCustom: false,
    filterClass: '',
    baseRecipeName: baseName || matchedRecipe?.name,
    colorName,
    label: bag.name || 'Ready-Made Bag'
  };
}
