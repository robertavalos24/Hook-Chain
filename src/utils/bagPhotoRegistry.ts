import React from 'react';
import { compressAndReadImage } from './imageUtils';

export interface BagPhotoDefinition {
  id: string;
  name: string;
  label: string;
  filename: string;
  aliases: string[];
  category: 'Chelsea' | 'Sam Clutch';
  desc: string;
  defaultPath: string;
}

export const BAG_PHOTO_DEFINITIONS: BagPhotoDefinition[] = [
  {
    id: 'chelsea-beige',
    name: 'Chelsea (Beige)',
    label: 'Chelsea Standard',
    filename: 'Chelsea_beige.jpg',
    aliases: ['chelsea_beige.jpg', 'chelsea.jpg', 'chelsea beige', 'chelsea standard'],
    category: 'Chelsea',
    desc: 'Standard size shoulder bag with rounded loop handle & corner tassel',
    defaultPath: ''
  },
  {
    id: 'chelsea-mini-beige',
    name: 'Chelsea MINI (Beige)',
    label: 'Chelsea MINI',
    filename: 'Chelsea MINI_beige.jpg',
    aliases: ['chelsea mini_beige.jpg', 'chelsea_mini_beige.jpg', 'chelsea mini.jpg', 'chelsea mini', 'mini beige'],
    category: 'Chelsea',
    desc: 'Petite mini knit silhouette with round handle & corner tassel',
    defaultPath: ''
  },
  {
    id: 'chelsea-double-beige',
    name: 'Chelsea Double (Beige)',
    label: 'Chelsea Double',
    filename: 'Chelsea Double_beige.jpg',
    aliases: ['chelsea double_beige.jpg', 'chelsea double.jpg', 'chelsea double'],
    category: 'Chelsea',
    desc: 'Oversized double-strand shoulder bag with rounded loop handle & corner tassel',
    defaultPath: ''
  },
  {
    id: 'sam-handle-beige',
    name: 'Sam Clutch - Top Handle (Beige)',
    label: 'Top Handle (Beige)',
    filename: 'Sam Clutch_beige.jpg',
    aliases: ['sam clutch_beige.jpg', 'sam clutch.jpg', 'sam clutch', 'top handle beige', 'handle beige'],
    category: 'Sam Clutch',
    desc: 'Classic clutch with integrated oval top handle cutout & brass logo plate',
    defaultPath: ''
  },
  {
    id: 'sam-handle-seq-beige',
    name: 'Sam Clutch with Sequins (Beige)',
    label: 'Top Handle + Sequins',
    filename: 'Sam Clutch with Sequins_beige.jpg',
    aliases: ['sam clutch with sequins_beige.jpg', 'sam clutch with sequins.jpg', 'handle sequins', 'sequins top handle'],
    category: 'Sam Clutch',
    desc: 'Top handle clutch embellished with cascading shimmering gold disc sequins',
    defaultPath: ''
  },
  {
    id: 'sam-no-handle-beige',
    name: 'Sam Clutch No Handle (Beige)',
    label: 'No Handle Pouch',
    filename: 'Sam Cluth No Handle_beige.jpg',
    aliases: ['sam cluth no handle_beige.jpg', 'sam clutch no handle_beige.jpg', 'sam clutch no handle.jpg', 'no handle beige', 'clasp pouch'],
    category: 'Sam Clutch',
    desc: 'Sleek clutch pouch with gold metal clasp frame & brass logo plate',
    defaultPath: ''
  },
  {
    id: 'sam-no-handle-seq-beige',
    name: 'Same Clutch no handle with sequins (Beige)',
    label: 'No Handle + Sequins',
    filename: 'Same Clutch no handle with sequins_beige.jpg',
    aliases: ['same clutch no handle with sequins_beige.jpg', 'sam clutch no handle with sequins_beige.jpg', 'no handle sequins', 'pouch sequins'],
    category: 'Sam Clutch',
    desc: 'Metal clasp pouch embellished with cascading shimmering gold disc sequins',
    defaultPath: ''
  },
  {
    id: 'sam-handle-fringe-beige',
    name: 'Sam Clutch with Fringe (Beige)',
    label: 'Top Handle + Fringe',
    filename: 'Sam Clutch with Fringe_beige.jpg',
    aliases: ['fringe top handle', 'handle fringe'],
    category: 'Sam Clutch',
    desc: 'Top handle clutch featuring dramatic cascading fringe detailing',
    defaultPath: ''
  },
  {
    id: 'sam-no-handle-fringe-beige',
    name: 'Sam Clutch no handle with Fringe (Beige)',
    label: 'No Handle + Fringe',
    filename: 'Sam Clutch no handle with fringe_beige.jpg',
    aliases: ['no handle fringe', 'pouch fringe'],
    category: 'Sam Clutch',
    desc: 'Metal clasp pouch featuring dramatic cascading fringe detailing',
    defaultPath: ''
  },
  {
    id: 'sam-handle-seq-fringe-beige',
    name: 'Sam Clutch with Sequins and Fringe (Beige)',
    label: 'Top Handle + Sequins + Fringe',
    filename: 'Sam Clutch with Sequins and Fringe_beige.jpg',
    aliases: ['handle sequins fringe', 'top handle sequins fringe'],
    category: 'Sam Clutch',
    desc: 'Top handle clutch embellished with cascading shimmering gold disc sequins and dramatic fringe',
    defaultPath: ''
  },
  {
    id: 'sam-no-handle-seq-fringe-beige',
    name: 'Sam Clutch no handle with Sequins and Fringe (Beige)',
    label: 'No Handle + Sequins + Fringe',
    filename: 'Sam Clutch no handle with Sequins and Fringe_beige.jpg',
    aliases: ['no handle sequins fringe', 'pouch sequins fringe'],
    category: 'Sam Clutch',
    desc: 'Metal clasp pouch featuring both sparkling sequins and cascading fringe detailing',
    defaultPath: ''
  }
];

const STORAGE_KEY = 'hc_custom_real_bag_photos';
const READY_MADE_STORAGE_KEY = 'hc_ready_made_uploaded_photos';

function isStorageAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function safeGetItem(key: string): string | null {
  try {
    if (isStorageAvailable()) {
      return window.localStorage.getItem(key);
    }
  } catch (err) {}
  return null;
}

function safeSetItem(key: string, value: string): void {
  try {
    if (isStorageAvailable()) {
      window.localStorage.setItem(key, value);
    }
  } catch (err) {}
}

function safeDispatchEvent(name: string, detail: any): void {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(name, { detail }));
    }
  } catch (err) {}
}

// In-memory cache + localStorage persistence
let cachedPhotos: Record<string, string> = {};
let cachedReadyMadePhotos: Record<string, string> = {};

export function loadStoredBagPhotos(): Record<string, string> {
  try {
    const raw = safeGetItem(STORAGE_KEY);
    if (raw) {
      cachedPhotos = JSON.parse(raw);
    }
  } catch (err) {
    console.warn('Failed to load stored bag photos', err);
  }
  return cachedPhotos;
}

export function loadStoredReadyMadePhotos(): Record<string, string> {
  try {
    const raw = safeGetItem(READY_MADE_STORAGE_KEY);
    if (raw) {
      cachedReadyMadePhotos = JSON.parse(raw);
    }
  } catch (err) {
    console.warn('Failed to load stored ready-made photos', err);
  }
  return cachedReadyMadePhotos;
}

export function saveStoredBagPhoto(id: string, dataUrl: string) {
  cachedPhotos[id] = dataUrl;
  try {
    safeSetItem(STORAGE_KEY, JSON.stringify(cachedPhotos));
    safeDispatchEvent('hc-bag-photos-updated', { id, dataUrl });
  } catch (err) {
    console.warn('Failed to persist bag photo to storage', err);
  }
}

export function saveMultipleBagPhotos(photos: Record<string, string>) {
  cachedPhotos = { ...cachedPhotos, ...photos };
  try {
    safeSetItem(STORAGE_KEY, JSON.stringify(cachedPhotos));
    safeDispatchEvent('hc-bag-photos-updated', cachedPhotos);
  } catch (err) {
    console.warn('Failed to persist bag photos to storage', err);
  }
}

export function normalizeReadyMadeKey(nameOrId?: string): string {
  if (!nameOrId) return '';
  return nameOrId.toLowerCase().trim().replace(/[^a-z0-9]/g, '_');
}

/**
 * Permanently stores a user-uploaded photo for a ready-made bag so it overwrites any non-uploaded photo
 */
export function saveReadyMadeBagPhoto(id: string, name: string, dataUrl: string) {
  loadStoredReadyMadePhotos();
  if (id) {
    cachedReadyMadePhotos[id] = dataUrl;
    cachedReadyMadePhotos[`id_${id}`] = dataUrl;
  }
  if (name) {
    const norm = normalizeReadyMadeKey(name);
    if (norm) {
      cachedReadyMadePhotos[`name_${norm}`] = dataUrl;
    }
  }
  try {
    safeSetItem(READY_MADE_STORAGE_KEY, JSON.stringify(cachedReadyMadePhotos));
    safeDispatchEvent('hc-ready-made-photos-updated', { id, name, dataUrl });
  } catch (err) {
    console.warn('Failed to persist ready-made photo to storage', err);
  }
}

/**
 * Retrieves a user-uploaded photo for a ready-made bag by ID or bag name
 */
export function getReadyMadeBagPhoto(id?: string, name?: string): string | null {
  loadStoredReadyMadePhotos();
  if (id) {
    if (cachedReadyMadePhotos[id]) return cachedReadyMadePhotos[id];
    if (cachedReadyMadePhotos[`id_${id}`]) return cachedReadyMadePhotos[`id_${id}`];
  }
  if (name) {
    const norm = normalizeReadyMadeKey(name);
    if (norm && cachedReadyMadePhotos[`name_${norm}`]) {
      return cachedReadyMadePhotos[`name_${norm}`];
    }
  }
  return null;
}

/**
 * Removes a user-uploaded photo from storage
 */
export function removeReadyMadeBagPhoto(id?: string, name?: string) {
  loadStoredReadyMadePhotos();
  if (id) {
    delete cachedReadyMadePhotos[id];
    delete cachedReadyMadePhotos[`id_${id}`];
  }
  if (name) {
    const norm = normalizeReadyMadeKey(name);
    if (norm) {
      delete cachedReadyMadePhotos[`name_${norm}`];
    }
  }
  try {
    safeSetItem(READY_MADE_STORAGE_KEY, JSON.stringify(cachedReadyMadePhotos));
    safeDispatchEvent('hc-ready-made-photos-updated', { id, name, dataUrl: null });
  } catch (err) {}
}

export function cleanImageUrl(url?: string): string {
  if (!url || typeof url !== 'string') return '';
  let trimmed = url.trim();
  if (!trimmed || trimmed === 'undefined' || trimmed === 'null' || trimmed === '[]' || trimmed === '{}' || trimmed === '""') return '';

  // 1. If base64 or blob, return as is (these are uploads from iPad or local)
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return trimmed;
  }
  
  // Remove local file links from home computer
  if (trimmed.startsWith('C:\\') || trimmed.startsWith('file://') || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
    return '';
  }

  // Strip wrapping quotes, brackets, or markdown image syntax ![alt](url)
  trimmed = trimmed.replace(/^["'`<(\[]+|["'`>)\]]+$/g, '').trim();
  const mdMatch = trimmed.match(/!\[.*?\]\((.*?)\)/);
  if (mdMatch && mdMatch[1]) {
    trimmed = mdMatch[1].trim();
  }

  // If already routed through our proxy CDN, return as is
  if (trimmed.startsWith('https://wsrv.nl/?url=') || trimmed.startsWith('https://images.weserv.nl/?url=') || trimmed.startsWith('https://i0.wp.com/')) {
    return trimmed;
  }

  // 2. Imgur parsing (force through wsrv.nl proxy to bypass Imgur's 403 Forbidden hotlink blocks)
  if (trimmed.includes('imgur.com') || trimmed.includes('imgur.io')) {
    // Check if there is a hash which represents the actual image ID in gallery links
    const hashMatch = trimmed.match(/#([a-zA-Z0-9]+)$/);
    if (hashMatch && hashMatch[1]) {
      return `https://wsrv.nl/?url=i.imgur.com/${hashMatch[1]}.jpg&default=1`;
    }

    // Remove query params and trailing slashes
    const cleanUrl = trimmed.split('?')[0].split('#')[0].replace(/\/+$/, '');
    
    // Pattern A: Direct link with extension (e.g. i.imgur.com/abc1234.png, imgur.com/abc1234.jpg)
    const directExtMatch = cleanUrl.match(/(?:i\.|m\.)?imgur\.(?:com|io)\/(?:a\/|gallery\/|t\/[^\/]+\/)?([a-zA-Z0-9]+)\.(jpg|jpeg|png|gif|webp)/i);
    if (directExtMatch && directExtMatch[1]) {
      const id = directExtMatch[1];
      const ext = directExtMatch[2].toLowerCase();
      return `https://wsrv.nl/?url=i.imgur.com/${id}.${ext}&default=1`;
    }

    // Pattern B: Album, gallery, or bare page link (e.g. imgur.com/a/abc1234, imgur.com/abc1234, i.imgur.com/abc1234)
    const pageMatch = cleanUrl.match(/(?:i\.|m\.)?imgur\.(?:com|io)\/(?:a\/|gallery\/|t\/[^\/]+\/)?([a-zA-Z0-9]+)$/i);
    if (pageMatch && pageMatch[1]) {
      const id = pageMatch[1];
      const reserved = ['a', 'gallery', 'upload', 'signin', 'register', 'user', 'about', 't', 'delete', 'download', 'tools'];
      if (!reserved.includes(id.toLowerCase())) {
        return `https://wsrv.nl/?url=i.imgur.com/${id}.jpg&default=1`;
      }
    }
  }

  // 3. Google Drive parsing
  if (trimmed.includes('drive.google.com')) {
    const fileIdMatch = trimmed.match(/\/d\/([a-zA-Z0-9_-]+)/) || trimmed.match(/id=([a-zA-Z0-9_-]+)/);
    if (fileIdMatch && fileIdMatch[1]) {
      return `https://lh3.googleusercontent.com/d/${fileIdMatch[1]}`;
    }
  }

  // 4. Dropbox parsing
  if (trimmed.includes('dropbox.com')) {
    let dbx = trimmed.replace('www.dropbox.com', 'dl.dropboxusercontent.com');
    dbx = dbx.replace(/[?&]dl=0/, '?dl=1');
    if (!dbx.includes('?dl=1') && !dbx.includes('raw=1')) {
      dbx += dbx.includes('?') ? '&raw=1' : '?raw=1';
    }
    return dbx;
  }

  // 5. ImgBB parsing (ibb.co)
  if (trimmed.includes('ibb.co') && !trimmed.includes('i.ibb.co')) {
    return `https://wsrv.nl/?url=${encodeURIComponent(trimmed)}&default=1`;
  }

  // 6. Protocol sanitation
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
    trimmed = 'https://' + trimmed;
  }
  if (trimmed.startsWith('http://')) {
    trimmed = trimmed.replace('http://', 'https://');
  }

  return trimmed;
}

export function isUserUploadedPhoto(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed === 'undefined' || trimmed === 'null' || trimmed === '[]' || trimmed === '{}') return false;
  if (trimmed.includes('placehold.co') || trimmed.includes('via.placeholder.com')) return false;
  
  const cleaned = cleanImageUrl(trimmed);
  if (!cleaned) return false;
  
  return true;
}

/**
 * Universal image error fallback handler
 * If an image fails to load (e.g. Imgur .jpg vs .png, or host hotlink blocking),
 * it seamlessly switches to an alternative format or resilient CDN proxy
 */
export function handleImageErrorFallback(e: React.SyntheticEvent<HTMLImageElement, Event>) {
  const img = e.currentTarget;
  const currentSrc = img.src || '';
  const attempts = Number(img.getAttribute('data-error-attempts') || '0');

  // Attempt 1: If it's a proxied Imgur URL ending in .jpg, try with .png (or vice versa)
  if (attempts === 0) {
    img.setAttribute('data-error-attempts', '1');
    if (currentSrc.includes('i.imgur.com') && currentSrc.includes('.jpg')) {
      img.src = currentSrc.replace(/\.jpg/g, '.png');
      return;
    } else if (currentSrc.includes('i.imgur.com') && currentSrc.includes('.png')) {
      img.src = currentSrc.replace(/\.png/g, '.jpeg');
      return;
    }
  }

  // Attempt 2: Try WordPress Photon proxy (i0.wp.com)
  if (attempts <= 1) {
    img.setAttribute('data-error-attempts', '2');
    const imgurMatch = currentSrc.match(/i\.imgur\.com\/([a-zA-Z0-9]+)\.(jpg|jpeg|png|gif|webp)/i);
    if (imgurMatch) {
      img.src = `https://i0.wp.com/i.imgur.com/${imgurMatch[1]}.${imgurMatch[2]}`;
      return;
    }
  }

  // Attempt 3: Try images.weserv.nl direct query with default fallback
  if (attempts <= 2) {
    img.setAttribute('data-error-attempts', '3');
    const imgurMatch = currentSrc.match(/i\.imgur\.com\/([a-zA-Z0-9]+)\.(jpg|jpeg|png|gif|webp)/i);
    if (imgurMatch) {
      img.src = `https://images.weserv.nl/?url=https://i.imgur.com/${imgurMatch[1]}.${imgurMatch[2]}&default=1`;
      return;
    }
    if (currentSrc.startsWith('http://') || currentSrc.startsWith('https://')) {
      const cleanHost = currentSrc.replace(/^https?:\/\//, '');
      img.src = `https://images.weserv.nl/?url=${encodeURIComponent(cleanHost)}&default=1`;
      return;
    }
  }

  // Attempt 4: Try unproxied direct Imgur with referrerpolicy="no-referrer"
  if (attempts <= 3) {
    img.setAttribute('data-error-attempts', '4');
    const imgurMatch = currentSrc.match(/i\.imgur\.com\/([a-zA-Z0-9]+)\.(jpg|jpeg|png|gif|webp)/i);
    if (imgurMatch) {
      img.src = `https://i.imgur.com/${imgurMatch[1]}.${imgurMatch[2]}`;
      return;
    }
  }

  // If all attempts failed, hide the broken image element gracefully
  img.style.display = 'none';
}

export function getBagPhotoUrl(id: string): string {
  // Check user uploaded custom image in storage
  if (!cachedPhotos || Object.keys(cachedPhotos).length === 0) {
    loadStoredBagPhotos();
  }
  if (cachedPhotos[id] && isUserUploadedPhoto(cachedPhotos[id])) {
    return cachedPhotos[id];
  }

  return '';
}

/**
 * Automatically detects which bag model an uploaded image file belongs to based on filename
 */
export function matchUploadedFileToBagId(fileName: string): string | null {
  const lower = fileName.toLowerCase().trim();

  
  
  

  

  // Match Double Chelsea
  if (lower.includes('double') && lower.includes('chelsea')) {
    return 'chelsea-double-beige';
  }

  // Match MINI Chelsea
  if (lower.includes('mini') && lower.includes('chelsea')) {
    return 'chelsea-mini-beige';
  }
  // Match Standard Chelsea
  if (lower.includes('chelsea')) {
    return 'chelsea-beige';
  }

  // Match No Handle with Sequins and Fringe
  if ((lower.includes('no handle') || lower.includes('no_handle') || lower.includes('pouch')) && (lower.includes('sequin') || lower.includes('sparkle')) && lower.includes('fringe')) {
    return 'sam-no-handle-seq-fringe-beige';
  }

  // Match No Handle with Sequins
  if ((lower.includes('no handle') || lower.includes('no_handle') || lower.includes('pouch')) && (lower.includes('sequin') || lower.includes('sparkle'))) {
    return 'sam-no-handle-seq-beige';
  }

  // Match No Handle with Fringe
  if ((lower.includes('no handle') || lower.includes('no_handle') || lower.includes('pouch')) && lower.includes('fringe')) {
    return 'sam-no-handle-fringe-beige';
  }

  // Match No Handle Plain
  if (lower.includes('no handle') || lower.includes('no_handle') || lower.includes('cluth no handle') || lower.includes('pouch')) {
    return 'sam-no-handle-beige';
  }

  // Match Handle with Sequins and Fringe
  if ((lower.includes('sequin') || lower.includes('sparkle')) && lower.includes('fringe')) {
    return 'sam-handle-seq-fringe-beige';
  }

  // Match Handle with Sequins
  if (lower.includes('sequin') || lower.includes('sparkle')) {
    return 'sam-handle-seq-beige';
  }

  // Match Handle with Fringe
  if (lower.includes('fringe')) {
    return 'sam-handle-fringe-beige';
  }

  // Match Handle Plain
  if (lower.includes('clutch') || lower.includes('sam')) {
    return 'sam-handle-beige';
  }

  return null;
}
