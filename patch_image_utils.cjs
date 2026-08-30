const fs = require('fs');
let content = fs.readFileSync('src/utils/imageUtils.ts', 'utf8');

const target = `export function getBagColorwayPhoto(
  recipe?: Recipe | null,
  colorwayIdentifier?: string | null,
  materials?: Material[]
): string | undefined {
  if (!recipe) return undefined;

  const colorwayMap = recipe.colorwayImages;

  if (colorwayMap && colorwayIdentifier && Object.keys(colorwayMap).length > 0) {`;

const injected = `import { CLUTCH_OPTION_IMAGES, CHELSEA_OPTION_IMAGES } from './clutchVisuals';

export function getBagColorwayPhoto(
  recipe?: Recipe | null,
  colorwayIdentifier?: string | null,
  materials?: Material[]
): string | undefined {
  if (!recipe) return undefined;

  let colorwayMap = recipe.colorwayImages || {};
  
  // Fallback to hardcoded visuals if not found in recipe
  const recipeNameLower = recipe.name.toLowerCase();
  if (recipeNameLower.includes('sam') || recipeNameLower.includes('clutch')) {
    colorwayMap = { ...CLUTCH_OPTION_IMAGES, ...colorwayMap };
  } else if (recipeNameLower.includes('chelsea')) {
    colorwayMap = { ...CHELSEA_OPTION_IMAGES, ...colorwayMap };
  }

  if (colorwayMap && colorwayIdentifier && Object.keys(colorwayMap).length > 0) {`;

content = content.replace(target, injected);
fs.writeFileSync('src/utils/imageUtils.ts', content);
console.log('patched image utils');
