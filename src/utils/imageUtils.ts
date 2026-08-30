import { Recipe, Material } from '../types';

/**
 * Compresses an uploaded image file on the client using HTML5 Canvas
 * to a lightweight data URL (JPEG/WebP) to prevent quota issues in localStorage and Sheets.
 */
export async function compressAndReadImage(
  file: File,
  maxWidth = 900,
  maxHeight = 900,
  quality = 0.85
): Promise<string> {
  return new Promise((resolve, reject) => {
    // If file is SVG, read directly as data URL
    if (file.type === 'image/svg+xml') {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // Calculate aspect ratio scaling without distortion
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.max(1, Math.round(img.width * ratio));
          height = Math.max(1, Math.round(img.height * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }

        // Enable high-quality image smoothing for ultra-sharp downscaling
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        let currentQuality = quality;
        let currentWidth = width;
        let currentHeight = height;
        
        const tryCompress = (): string => {
          let dataUrl = '';
          try {
            dataUrl = canvas.toDataURL('image/webp', currentQuality);
            if (!dataUrl.startsWith('data:image/webp')) {
              dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
            }
          } catch (err) {
            dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
          }
          
          // Google Sheets cell character limit is 50,000.
          // We target a safe and spacious 46,000 character limit to preserve stunning details.
          if (dataUrl.length > 46000) {
            if (currentQuality > 0.35) {
              // Gently drop quality first to preserve original crisp dimensions
              currentQuality -= 0.1;
            } else {
              // Gently scale down dimensions (by 15% steps) if quality is already low
              currentWidth = Math.max(50, Math.round(currentWidth * 0.85));
              currentHeight = Math.max(50, Math.round(currentHeight * 0.85));
            }
            
            canvas.width = currentWidth;
            canvas.height = currentHeight;
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, currentWidth, currentHeight);
            return tryCompress();
          }
          return dataUrl;
        };

        resolve(tryCompress());
      };
      img.onerror = () => resolve(e.target?.result as string);
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Normalizes a color string for consistent key lookup
 */
export function getYarnColorSwatch(name: string): { bg: string; border?: string; isPattern?: boolean } {
  const n = (name || '').toLowerCase();
  if (n.includes('beige') || n.includes('tan') || n.includes('sand') || n.includes('oatmeal')) return { bg: '#D8C3A5', border: '#C2AC8F' };
  if (n.includes('greenish blue') || n.includes('greenish-blue') || n.includes('green blue') || n.includes('blue green') || n.includes('teal') || n.includes('turquoise') || n.includes('cyan') || n.includes('0d98ba')) {
    return { bg: '#0D98BA', border: '#0A7A95' };
  }
  if (n.includes('light blue') || n.includes('sky') || n.includes('baby blue') || n.includes('ice')) return { bg: '#8EB8E5', border: '#729CC9' };
  if (n.includes('navy') || n.includes('midnight') || n.includes('dark blue')) return { bg: '#000080', border: '#000050' };
  if (n.includes('denim') || n.includes('royal blue') || n.includes('blue')) return { bg: '#1560BD', border: '#0F488F' };
  if (n.includes('emerald') || n.includes('forest') || n.includes('sage') || n.includes('green') || n.includes('olive')) return { bg: '#2D7A58', border: '#1E533C' };
  if (n.includes('red') || n.includes('crimson') || n.includes('ruby') || n.includes('cherry')) return { bg: '#C83E3E', border: '#9E2A2B' };
  if (n.includes('burgundy') || n.includes('burgandy') || n.includes('wine') || n.includes('maroon')) return { bg: '#800020', border: '#5a0016' };
  if (n.includes('blush') || n.includes('pink') || n.includes('rose') || n.includes('coral') || n.includes('mauve')) return { bg: '#E89BB0', border: '#CF7D93' };
  if (n.includes('ivory') || n.includes('cream') || n.includes('white') || n.includes('snow')) return { bg: '#F8F6F0', border: '#DCD6CD' };
  if (n.includes('black') || n.includes('charcoal') || n.includes('midnight') || n.includes('onyx')) return { bg: '#242424', border: '#141414' };
  if (n.includes('yellow') || n.includes('gold') || n.includes('mustard') || n.includes('lemon')) return { bg: '#D4AF37', border: '#B89726' };
  if (n.includes('purple') || n.includes('lavender') || n.includes('lilac') || n.includes('violet')) return { bg: '#9D7EB7', border: '#7D6095' };
  if (n.includes('orange') || n.includes('rust') || n.includes('terracotta') || n.includes('peach')) return { bg: '#E07A5F', border: '#C05C42' };
  if (n.includes('brown') || n.includes('chocolate') || n.includes('mocha') || n.includes('camel')) return { bg: '#795548', border: '#5D4037' };
  if (n.includes('grey') || n.includes('gray') || n.includes('silver') || n.includes('slate')) return { bg: '#9E9E9E', border: '#757575' };
  if (n.includes('sequin')) return { bg: '#E5D4BA', border: '#D4AF37' };
  if (n.includes('leopard') || n.includes('cheetah')) return { bg: 'url("/leopard.jpg")', border: '#8B4513', isPattern: true };
  return { bg: '#8D7B68', border: '#706050' };
}

/**
 * Normalizes a color string for consistent key lookup
 */
export function normalizeColorKey(colorStr: string): string {
  return colorStr
    .toLowerCase()
    .replace(/\(.*?\)/g, '') // remove parenthetical remarks e.g. (Mooaske)
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

/**
 * Strips internal manufacturer prefixes and packaging details for customer-facing display
 */
export function cleanCustomerColorName(raw?: string): string {
  if (!raw) return 'Standard';
  return raw
    .replace(/^.*?-/i, '')
    .replace(/\s*\(\d+g\)/gi, '')
    .replace(/\s*\(\d+\s*skeins?\)/gi, '')
    .replace(/\s*yarn/gi, '')
    .trim();
}

/**
 * Finds the most accurate photo for a given Bag Model (Recipe)
 */
export function getBagColorwayPhoto(
  recipe?: Recipe | null,
  colorwayIdentifier?: string | null,
  materials?: Material[]
): string | undefined {
  if (!recipe) return undefined;
  return recipe.imageUrl || undefined;
}

