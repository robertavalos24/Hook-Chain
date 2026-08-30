const fs = require('fs');
let content = fs.readFileSync('src/utils/imageUtils.ts', 'utf8');

const target = `export function getBagColorwayPhoto(`;
const injected = `export function getBagColorwayPhoto(
  recipe?: Recipe | null,
  colorwayIdentifier?: string | null,
  materials?: Material[]
): string | undefined {
  if (!recipe) return undefined;
  let colorwayMap = recipe.colorwayImages || {};
  const recipeNameLower = recipe.name.toLowerCase();
  if (recipeNameLower.includes('sam') || recipeNameLower.includes('clutch')) {
    colorwayMap = { ...colorwayMap, ...CLUTCH_OPTION_IMAGES };
  } else if (recipeNameLower.includes('chelsea')) {
    colorwayMap = { ...colorwayMap, ...CHELSEA_OPTION_IMAGES };
  }
  console.log("getBagColorwayPhoto for", colorwayIdentifier, "map has", Object.keys(colorwayMap).length, "keys. Does it have Burgundy?", colorwayMap['Burgundy']);
  
  // restore old logic so it continues
`;

// wait, it's easier to just do it via sed or something, but i can just do string replace.
