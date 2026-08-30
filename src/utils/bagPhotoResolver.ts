import { Recipe, Material } from '../types';
import { getReadyMadeBagPhoto, saveReadyMadeBagPhoto, cleanImageUrl } from './bagPhotoRegistry';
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

/**
 * Parses bag metadata (Base Bag, Color/Yarn, Additions) from bag description or name
 */
export function parseBagDetails(bag: { name?: string; description?: string }): {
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
      } else if (trimmed.startsWith('Color/Yarn:') || trimmed.startsWith('Color:') || trimmed.startsWith('Yarn:')) {
        colorName = trimmed.replace(/^(Color\/Yarn:|Color:|Yarn:)/, '').trim();
      } else if (trimmed.startsWith('Additions:')) {
        additions = trimmed.replace('Additions:', '').trim();
      }
    }
  }

  // 2. Fall back to parsing title: e.g. "Sam Clutch - Burgundy" or "Chelsea Mini (Burgundy)"
  if (!baseName || !colorName) {
    const rawName = bag.name || '';
    if (rawName.includes(' - ')) {
      const parts = rawName.split(' - ');
      if (!baseName) baseName = parts[0].trim();
      if (!colorName && parts[1]) colorName = parts[1].replace(/yarn/i, '').trim();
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

  return { baseName, colorName, additions };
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
