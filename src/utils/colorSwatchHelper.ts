/**
 * Color Swatch Utility for Yarn, Fabric & Craft Materials
 * Extracts or maps aesthetic hex colors from explicit color hexes, image placeholders, or color names.
 */

export interface ColorSwatchInfo {
  hex: string;
  name: string;
  isLight: boolean;
}

const COLOR_DICTIONARY: Record<string, string> = {
  // Neutrals & Beiges
  'beige': '#E8DCC4',
  'cream': '#FFFDD0',
  'oatmeal': '#E3D7C5',
  'ecru': '#F5F5DC',
  'ivory': '#FFFFF0',
  'sand': '#D8C8B0',
  'camel': '#C19A6B',
  'tan': '#D2B48C',
  'taupe': '#B38B6D',
  'linen': '#FAF0E6',
  'vanilla': '#F3E5AB',
  'khaki': '#C3B091',

  // Earth Tones & Browns
  'brown': '#6E473B',
  'chocolate': '#4B3621',
  'coffee': '#6F4E37',
  'mocha': '#8B6F58',
  'chestnut': '#986960',
  'terracotta': '#E2725B',
  'rust': '#B7410E',
  'caramel': '#C68E42',
  'copper': '#B87333',
  'bronze': '#CD7F32',
  'cinnamon': '#D2691E',
  'clay': '#CC7A58',
  'amber': '#FFBF00',

  // Greens
  'sage': '#9CAF88',
  'sage green': '#9CAF88',
  'olive': '#808000',
  'olive green': '#708238',
  'moss': '#8A9A5B',
  'moss green': '#8A9A5B',
  'forest green': '#228B22',
  'forest': '#2D5A27',
  'emerald': '#50C878',
  'mint': '#98FF98',
  'mint green': '#98FF98',
  'eucalyptus': '#5F8575',
  'pistachio': '#93C572',
  'pine': '#01796F',
  'seafoam': '#93E9BE',
  'jade': '#00A86B',
  'green': '#4CAF50',

  // Pinks, Roses & Corals
  'dusty rose': '#DCAE96',
  'rose': '#FF007F',
  'blush': '#DE5D83',
  'blush pink': '#F8C8DC',
  'pink': '#FFC0CB',
  'baby pink': '#F4C2C2',
  'dusty pink': '#D8A19F',
  'coral': '#FF7F50',
  'salmon': '#FA8072',
  'peach': '#FFE5B4',
  'magenta': '#FF00FF',
  'fuchsia': '#C154C1',
  'mauve': '#E0B0FF',
  'petal': '#FFD1DC',

  // Reds & Burgundies
  'burgundy': '#800020',
  'burgandy': '#800020',
  'maroon': '#800000',
  'wine': '#722F37',
  'bordeaux': '#5C0120',
  'cherry': '#DE3163',
  'ruby': '#E0115F',
  'crimson': '#DC143C',
  'red': '#E53935',
  'brick': '#9C3336',

  // Blues
  'navy': '#000080',
  'navy blue': '#000080',
  'denim': '#1560BD',
  'sky blue': '#87CEEB',
  'baby blue': '#89CFF0',
  'dusty blue': '#6C8FA3',
  'slate blue': '#6A5ACD',
  'royal blue': '#4169E1',
  'cobalt': '#0047AB',
  'teal': '#008080',
  'cyan': '#00BCD4',
  'aqua': '#00FFFF',
  'blue': '#2196F3',
  'ocean': '#0077BE',

  // Purples & Lilacs
  'lavender': '#E6E6FA',
  'lilac': '#C8A2C8',
  'violet': '#8F00FF',
  'purple': '#800080',
  'plum': '#8E4585',
  'eggplant': '#614051',
  'amethyst': '#9966CC',
  'orchid': '#DA70D6',

  // Yellows & Oranges
  'mustard': '#E1AD01',
  'mustard yellow': '#E1AD01',
  'yellow': '#FFEB3B',
  'lemon': '#FFF44F',
  'butter': '#FFFD74',
  'gold': '#FFD700',
  'light gold': '#F7E7A8',
  'orange': '#FF9800',
  'tangerine': '#F28500',
  'apricot': '#FBCEB1',

  // Monochromes & Grays
  'black': '#1E1E1E',
  'white': '#FFFFFF',
  'off white': '#FAF9F6',
  'snow': '#FFFAFA',
  'gray': '#808080',
  'grey': '#808080',
  'charcoal': '#36454F',
  'silver': '#C0C0C0',
  'ash': '#B2BEB5',
  'slate': '#708090',
  'heather grey': '#9E9E9E',
  'heather gray': '#9E9E9E',

  // Prints / Patterns
  'leopard': '#C68E42',
  'zebra': '#2D2D2D',
  'camo': '#5E6B48',
};

/**
 * Determine if a hex color is light or dark for appropriate contrast borders/text
 */
export function isLightColor(hex: string): boolean {
  if (!hex || !hex.startsWith('#')) return true;
  const cleanHex = hex.replace('#', '');
  if (cleanHex.length !== 6 && cleanHex.length !== 3) return true;
  
  let r = 0, g = 0, b = 0;
  if (cleanHex.length === 3) {
    r = parseInt(cleanHex[0] + cleanHex[0], 16);
    g = parseInt(cleanHex[1] + cleanHex[1], 16);
    b = parseInt(cleanHex[2] + cleanHex[2], 16);
  } else {
    r = parseInt(cleanHex.substring(0, 2), 16);
    g = parseInt(cleanHex.substring(2, 4), 16);
    b = parseInt(cleanHex.substring(4, 6), 16);
  }

  // Calculate luminance
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.7;
}

/**
 * Extract or infer a color swatch from a Material item
 */
export function getMaterialColorSwatch(material: {
  name: string;
  colorHex?: string;
  imageUrl?: string;
  category?: string;
}): ColorSwatchInfo | null {
  // 1. Explicit colorHex on material
  if (material.colorHex && material.colorHex.startsWith('#')) {
    return {
      hex: material.colorHex,
      name: 'Custom Swatch',
      isLight: isLightColor(material.colorHex),
    };
  }

  // 2. Image URL is formatted as hex code (used in some bag builders)
  if (material.imageUrl && material.imageUrl.startsWith('#')) {
    return {
      hex: material.imageUrl,
      name: 'Colorway Swatch',
      isLight: isLightColor(material.imageUrl),
    };
  }

  // 3. Infer from material name
  const nameLower = (material.name || '').toLowerCase();
  
  // Look for multi-word matches first, then single words
  const sortedKeys = Object.keys(COLOR_DICTIONARY).sort((a, b) => b.length - a.length);
  for (const colorKey of sortedKeys) {
    // Word boundary or containment check
    const regex = new RegExp(`\\b${colorKey}\\b`, 'i');
    if (regex.test(nameLower) || nameLower.includes(colorKey)) {
      const hex = COLOR_DICTIONARY[colorKey];
      return {
        hex,
        name: colorKey.charAt(0).toUpperCase() + colorKey.slice(1),
        isLight: isLightColor(hex),
      };
    }
  }

  return null;
}
