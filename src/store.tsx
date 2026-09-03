import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User } from 'firebase/auth';
import { Material, Recipe, RecipeMaterial, Order, OrderStatus, Customer, VipSubscriber, SocialFeedPost, BagPattern } from './types';
import { PRESET_SOCIAL_POSTS } from './data/presetSocialData';
import { DEFAULT_BAG_PATTERNS } from './data/defaultBagPatterns';
import { 
  getReadyMadeBagPhoto, 
  saveReadyMadeBagPhoto, 
  removeReadyMadeBagPhoto, 
  saveStoredBagPhoto,
  saveReadyMadeMultiPhotos,
  isUserUploadedPhoto,
  cleanImageUrl,
  syncBagPhotosFromRemote,
  initBagPhotoFirebaseSync,
  persistBagPhotosToCloud
} from './utils/bagPhotoRegistry';
import {
  initAuth,
  googleSignIn,
  logout as firebaseLogout,
  setCachedAccessToken
} from './services/firebaseAuth';
import {
  createDatabaseSpreadsheet,
  ensureSpreadsheetStructure,
  upsertRowInSheet,
  pushFullDatabaseToSpreadsheet,
  formatMailingListSubscriberRow,
  formatOrderRow,
  formatMaterialRow,
  formatRecipeRow,
  formatSocialPostRow,
  SHEET_CONFIG
} from './services/googleSheets';
import {
  fetchFromFirebase,
  pushToFirebase,
  subscribeToFirebase,
  saveDocument as saveFirebaseDoc,
  deleteDocument as deleteFirebaseDoc
} from './services/firebaseSync';
import { db } from './services/firebase';
import { doc, getDocFromServer } from 'firebase/firestore';
import { 
  buildOwnerOrderNotification, 
  buildCustomerReservationEmail, 
  buildCustomerEmailHtml,
  buildCustomerOrderConfirmationEmail,
  DEFAULT_OWNER_EMAILS 
} from './utils/orderNotifications';

// Demo starter templates (purged from active database)
const DEMO_MATERIAL_IDS = new Set(['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8']);
const DEMO_MATERIAL_NAMES = new Set([
  'midnight black yarn (chunky)',
  'ivory cotton yarn',
  'emerald green velvet yarn',
  'blush pink chunky yarn',
  'crossbody chain (gold)',
  'gold magnetic clasp',
  'silver d-rings (1 inch)',
  'satin fabric lining (charcoal)'
]);

const DEMO_RECIPE_IDS = new Set(['r1', 'r2']);
const DEMO_RECIPE_NAMES = new Set([
  'classic clutch bag',
  'everyday shoulder tote'
]);

const DEMO_ORDER_IDS = new Set(['o1', 'o2']);
const DEMO_ORDER_CUSTOMERS = new Set([
  'alice smith',
  'jane doe'
]);

export function isDemoMaterial(m?: { id?: string; name?: string } | null): boolean {
  if (!m) return false;
  if (m.id && DEMO_MATERIAL_IDS.has(m.id)) return true;
  if (m.name && DEMO_MATERIAL_NAMES.has(m.name.trim().toLowerCase())) return true;
  return false;
}

export function isDemoRecipe(r?: { id?: string; name?: string } | null): boolean {
  if (!r) return false;
  if (r.id && DEMO_RECIPE_IDS.has(r.id)) return true;
  if (r.name && DEMO_RECIPE_NAMES.has(r.name.trim().toLowerCase())) return true;
  return false;
}

export function isDemoOrder(o?: { id?: string; customerName?: string } | null): boolean {
  if (!o) return false;
  if (o.id && DEMO_ORDER_IDS.has(o.id)) return true;
  if (o.customerName && DEMO_ORDER_CUSTOMERS.has(o.customerName.trim().toLowerCase())) return true;
  return false;
}

// Initial Mock Data (Zero demo items)
const INITIAL_MATERIALS: Material[] = [];
const INITIAL_RECIPES: Recipe[] = [];
const INITIAL_ORDERS: Order[] = [];

export const DEFAULT_CATEGORIES = [
  'Yarn',
  'Hardware',
  'Chains & Straps',
  'Lining & Fabric',
  'Ready-Made Bags',
  'Accessories',
  'Packaging',
  'Other'
];

interface AppContextType {
  materials: Material[];
  recipes: Recipe[];
  orders: Order[];
  customCategories: string[];
  addCustomCategory: (category: string) => void;
  deleteCustomCategory: (category: string) => void;
  deletedBrands: string[];
  deleteBrand: (brand: string) => void;
  addMaterial: (material: Omit<Material, 'id'>) => void;
  updateMaterial: (id: string, updates: Partial<Material>) => void;
  deleteMaterial: (id: string) => void;
  addRecipe: (recipe: Omit<Recipe, 'id'>) => void;
  updateRecipe: (id: string, updates: Partial<Recipe>) => void;
  deleteRecipe: (id: string) => void;
  toggleHideRecipe: (id: string) => void;
  bagPatterns: BagPattern[];
  addBagPattern: (pattern: Omit<BagPattern, 'id'>) => void;
  updateBagPattern: (id: string, updates: Partial<BagPattern>) => void;
  deleteBagPattern: (id: string) => void;
  resetDefaultPatterns: () => void;
  addOrder: (order: Omit<Order, 'id' | 'date'>) => Order;
  updateOrder: (id: string, updates: Partial<Order>) => void;
  updateOrderStatus: (id: string, status: OrderStatus) => void;
  deleteOrder: (id: string) => void;
  customers: Customer[];
  addCustomer: (customer: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>) => Customer;
  updateCustomer: (id: string, updates: Partial<Customer>) => void;
  deleteCustomer: (id: string) => void;
  syncCustomersFromOrders: () => { addedCount: number; updatedCount: number };
  importData: (data: { materials: Material[], recipes: Recipe[], orders: Order[], customers?: Customer[], customCategories?: string[] }) => void;
  exportBackup: () => void;
  lastBackupTime: string | null;
  isRestoreModalOpen: boolean;
  openRestoreModal: () => void;
  closeRestoreModal: () => void;
  restoreDefaults: () => void;
  restoreSnapshot: () => boolean;
  hasSnapshot: boolean;
  snapshotTime: string | null;
  paymentLink: string;
  setPaymentLink: (url: string) => void;
  acceptOnlinePayments: boolean;
  setAcceptOnlinePayments: (enabled: boolean) => void;
  isLoadingCloud: boolean;
  syncError: string | null;
    autoSendCrochetEmail: boolean;
  setAutoSendCrochetEmail: (enabled: boolean) => void;
  hideSoldOutReadyMadeBags: boolean;
  setHideSoldOutReadyMadeBags: (enabled: boolean) => void;
  emailTemplatePlaced: string;
  setEmailTemplatePlaced: (template: string) => void;
  emailTemplateCrocheting: string;
  setEmailTemplateCrocheting: (template: string) => void;
  emailTemplateCompleted: string;
  setEmailTemplateCompleted: (template: string) => void;
  emailTemplateDelayed: string;
  setEmailTemplateDelayed: (template: string) => void;
  sendCustomerEmail: (orderId: string, customOptions?: { to?: string; subject?: string; body?: string; html?: string; isCrocheting?: boolean; isCompleted?: boolean; isPlaced?: boolean; isDelayed?: boolean; isReservation?: boolean; isReceipt?: boolean }) => Promise<{ success: boolean; message: string; mailtoUrl?: string }>;
  // Owner Order Notifications
  ownerNotificationEmails: string[];
  setOwnerNotificationEmails: (emails: string[]) => void;
  sendOwnerOrderNotification: (orderId: string) => Promise<{ success: boolean; message: string }>;
  // Mailing List & Waitlist
  vipSubscribers: VipSubscriber[];
  addVipSubscriber: (sub: Omit<VipSubscriber, 'id' | 'dateSubscribed'>) => { success: boolean; message: string; isNew: boolean };
  removeVipSubscriber: (id: string) => void;
  clearAllVipSubscribers: () => void;
  // Social Feed & Branding
  socialPosts: SocialFeedPost[];
  addSocialPost: (post: Omit<SocialFeedPost, 'id'>) => void;
  updateSocialPost: (id: string, updates: Partial<SocialFeedPost>) => void;
  deleteSocialPost: (id: string) => void;
  socialBrandConfig: {
    instagramHandle: string;
    tiktokHandle: string;
    instagramUrl: string;
    tiktokUrl: string;
    brandHashtag: string;
    instagramWidgetCode?: string;
    fallbackInstagramWidgetCode?: string;
    activeWidget?: 'primary' | 'fallback';
    customInstagramLinks?: string[];
  };
  updateSocialBrandConfig: (config: Partial<{
    instagramHandle: string;
    tiktokHandle: string;
    instagramUrl: string;
    tiktokUrl: string;
    brandHashtag: string;
    instagramWidgetCode?: string;
    fallbackInstagramWidgetCode?: string;
    activeWidget?: 'primary' | 'fallback';
    customInstagramLinks?: string[];
  }>) => void;
  // Google Sheets Direct OAuth & Sync
  googleUser: User | null;
  googleToken: string | null;
  googleSpreadsheetId: string;
  setGoogleSpreadsheetId: (id: string) => void;
  googleSpreadsheetUrl: string;
  isGoogleConnected: boolean;
  isSyncingGoogleSheets: boolean;
  googleSyncMessage: string | null;
  connectGoogleAccount: () => Promise<void>;
  disconnectGoogleAccount: () => Promise<void>;
  createOrConnectSpreadsheet: (existingId?: string) => Promise<{ success: boolean; url?: string; message: string }>;
  syncEverythingToGoogleSheets: () => Promise<{ success: boolean; message: string }>;
  // Firebase Cloud Database
  isSyncingFirebase: boolean;
  firebaseSyncMessage: string | null;
  saveAllToFirebase: () => Promise<{ success: boolean; message: string }>;
  loadAllFromFirebase: () => Promise<{ success: boolean; message: string }>;
  // Admin PIN & Access Control
  adminPin: string;
  setAdminPin: (pin: string) => void;
  isAdminAuthenticated: boolean;
  setIsAdminAuthenticated: (auth: boolean) => void;
  loginAdmin: (pin: string) => boolean;
  logoutAdmin: () => void;
  isAdminModalOpen: boolean;
  openAdminModal: () => void;
  closeAdminModal: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function normalizeMaterials(raw: any[], currentMaterials?: Material[]): Material[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(m => {
      if (!m || typeof m !== 'object') return false;
      if (isDemoMaterial(m)) return false;
      const id = m.id ? String(m.id).trim() : '';
      const name = m.name || m['Material Name'] || '';
      if ((!id || id === 'null') && (!name || String(name).trim() === '' || String(name).trim().toLowerCase() === 'null')) {
        return false;
      }
      return true;
    })
    .map(m => {
      const existing = currentMaterials?.find(e => e.id === m.id || (m.name && e.name && e.name.trim().toLowerCase() === String(m.name).trim().toLowerCase()));
      const rawCat = m.category !== undefined && m.category !== null ? String(m.category).trim() : '';
      const cat = rawCat || existing?.category || (m.unit === 'skeins' || (m.name && String(m.name).toLowerCase().includes('yarn')) ? 'Yarn' : 'Hardware');
      
      const rawBrand = m.brand ?? m['Brand'] ?? m['brand'] ?? m['Brand Name'] ?? m['brand_name'] ?? m['Manufacturer'] ?? existing?.brand ?? undefined;
      const cleanBrand = rawBrand ? String(rawBrand).trim() : undefined;

      const rawPrem = m.premiumSurcharge !== undefined && m.premiumSurcharge !== null && m.premiumSurcharge !== ''
        ? m.premiumSurcharge
        : (m['Premium Surcharge'] ?? m['Yarn Premium'] ?? m['Brand Premium'] ?? m['brandPremium'] ?? m['premium'] ?? m['Premium Price'] ?? undefined);
      const cleanPrem = rawPrem !== undefined ? (typeof rawPrem === 'number' ? rawPrem : parseFloat(String(rawPrem).replace(/[^0-9.-]+/g, '')) || 0) : undefined;

      const rawRetSurcharge = m.retailSurcharge !== undefined && m.retailSurcharge !== null && m.retailSurcharge !== ''
        ? m.retailSurcharge
        : (m['Retail Surcharge'] ?? m['retailSurcharge'] ?? m['retail_surcharge'] ?? undefined);
      const cleanRetSurcharge = rawRetSurcharge !== undefined ? (typeof rawRetSurcharge === 'number' ? rawRetSurcharge : parseFloat(String(rawRetSurcharge).replace(/[^0-9.-]+/g, '')) || 0) : undefined;

      const isReadyMade = cat === 'Ready-Made Bags' || m.unit === 'bags';
      let finalPrem = cleanPrem;
      let finalRetSurcharge = cleanRetSurcharge;
      if (!isReadyMade) {
        if (finalPrem !== undefined && finalRetSurcharge === undefined) {
          finalRetSurcharge = finalPrem;
        } else if (finalRetSurcharge !== undefined && finalPrem === undefined) {
          finalPrem = finalRetSurcharge;
        }
      }

      const rawLink = m.link ?? m['link'] ?? m['Link'] ?? m['Amazon Link'] ?? m['AmazonLink'] ?? m['amazon_link'] ?? m['amazonLink'] ?? m['Product Link'] ?? m['ProductLink'] ?? m['URL'] ?? m['url'] ?? m['linkUrl'] ?? existing?.link ?? undefined;
      const cleanLink = rawLink ? String(rawLink).trim() : undefined;

      const rawPkgType = m.purchasePackageType ?? m['purchasePackageType'] ?? m['Package Type'] ?? m['Purchase Type'] ?? m['package_type'] ?? existing?.purchasePackageType ?? undefined;
      const rawPkgQty = m.packageQuantity ?? m['packageQuantity'] ?? m['Package Quantity'] ?? m['Pack Qty'] ?? m['pack_qty'] ?? m['Units Per Pack'] ?? existing?.packageQuantity ?? undefined;
      const cleanPkgQty = rawPkgQty !== undefined && rawPkgQty !== null && rawPkgQty !== '' ? Number(rawPkgQty) : undefined;

      const rawPkgPrice = m.packagePrice ?? m['packagePrice'] ?? m['Package Price'] ?? m['Pack Price'] ?? m['pack_price'] ?? existing?.packagePrice ?? undefined;
      const cleanPkgPrice = rawPkgPrice !== undefined && rawPkgPrice !== null && rawPkgPrice !== '' ? (typeof rawPkgPrice === 'number' ? rawPkgPrice : parseFloat(String(rawPkgPrice).replace(/[^0-9.-]+/g, '')) || 0) : undefined;

      const rawGramsPerUnit = m.gramsPerUnit ?? m['Grams Per Unit'] ?? m['grams_per_unit'] ?? m['gramsPerSkein'] ?? m['Grams Per Skein'] ?? existing?.gramsPerUnit ?? undefined;
      let cleanGramsPerUnit = rawGramsPerUnit !== undefined && rawGramsPerUnit !== null && rawGramsPerUnit !== '' ? Number(rawGramsPerUnit) : undefined;
      if (!cleanGramsPerUnit) {
        const lowerMName = String(m.name || m['Material Name'] || '').toLowerCase();
        if (lowerMName.includes('burgundy') || lowerMName.includes('burgandy') || lowerMName.includes('400g') || lowerMName.includes('400 g')) {
          cleanGramsPerUnit = 400;
        } else if (lowerMName.includes('leopard') || lowerMName.includes('lepard') || lowerMName.includes('800g')) {
          cleanGramsPerUnit = 800;
        } else if (lowerMName.includes('moosake') || lowerMName.includes('mooaske') || lowerMName.includes('200g')) {
          cleanGramsPerUnit = 200;
        }
      }

      const rawLengthMeters = m.lengthMeters ?? m['Length (m)'] ?? m['lengthMeters'] ?? m['Length in Meters'] ?? m['length_meters'] ?? m['meters'] ?? existing?.lengthMeters ?? undefined;
      const cleanLengthMeters = rawLengthMeters !== undefined && rawLengthMeters !== null && rawLengthMeters !== '' ? Number(rawLengthMeters) : undefined;

      const rawDescription = m.description ?? m['Description'] ?? existing?.description ?? undefined;

      let cleanImage: string | undefined = undefined;
      const rawImg = m.imageUrl || m['Image URL'] || m['imageUrl'] || m.image || m.photo || existing?.imageUrl || undefined;
      const matId = String(m.id || '');
      const matName = String(m.name || m['Material Name'] || '');

      if (isReadyMade) {
        const storedUserPhoto = getReadyMadeBagPhoto(matId, matName);
        if (storedUserPhoto) {
          cleanImage = cleanImageUrl(storedUserPhoto) || undefined;
        } else if (rawImg && typeof rawImg === 'string') {
          cleanImage = cleanImageUrl(rawImg) || undefined;
        }
      } else {
        if (rawImg && typeof rawImg === 'string') {
          cleanImage = cleanImageUrl(rawImg) || undefined;
        }
      }
      
      const lowerMNameCheck = String(m.name || m['Material Name'] || '').toLowerCase();
      if ((lowerMNameCheck.includes('leopard') || lowerMNameCheck.includes('cheetah')) && (!cleanImage || cleanImage.includes('placeholder'))) {
        cleanImage = "/leopard.jpg";
      }

      return {
        id: String(m.id || `m${Date.now()}_${Math.random().toString(36).substr(2, 4)}`),
        name: m.name || m['Material Name'] || 'Untitled Material',
        brand: cleanBrand,
        unitCost: typeof m.unitCost === 'number' ? m.unitCost : parseFloat(String(m.unitCost ?? m['Unit Cost'] ?? 0).replace(/[^0-9.-]+/g, '')) || 0,
        stock: typeof m.stock === 'number' ? m.stock : parseFloat(String(m.stock ?? m['Stock'] ?? 0).replace(/[^0-9.-]+/g, '')) || 0,
        unit: m.unit || m['Unit'] || 'units',
        category: cat,
        lowStockThreshold: m.lowStockThreshold !== undefined && m.lowStockThreshold !== null && m.lowStockThreshold !== '' ? Number(m.lowStockThreshold) : 5,
        imageUrl: cleanImage,
        yarnType: m.yarnType || m['Yarn Type'] || m['yarn_type'] || existing?.yarnType || undefined,
        premiumSurcharge: finalPrem,
        brandPremium: finalPrem,
        retailSurcharge: finalRetSurcharge,
        link: cleanLink || undefined,
        purchasePackageType: rawPkgType,
        packageQuantity: cleanPkgQty,
        packagePrice: cleanPkgPrice,
        gramsPerUnit: cleanGramsPerUnit,
        lengthMeters: cleanLengthMeters,
        description: rawDescription,
        retailType: m.retailType || existing?.retailType || undefined,
        usedMaterials: m.usedMaterials || existing?.usedMaterials || undefined,
      };
    });
}

export function getCommittedStockMap(orders: Order[], recipes: Recipe[], materials: Material[]): Map<string, number> {
  const committedMap = new Map<string, number>();
  
  orders.forEach(order => {
    if (order.status === 'Paid & Complete' || order.status === 'Unpaid & Complete') return;
    
    const recipe = recipes.find(r => r.id === order.recipeId);
    const recipeNameLower = (recipe?.name || '').toLowerCase();
    
    const mats = order.actualMaterials && order.actualMaterials.length > 0 
      ? order.actualMaterials 
      : (recipe?.materials || []);
      
    mats.forEach(rm => {
      if (!rm.materialId) return;
      const mat = findMaterial(materials, rm.materialId);
      if (!mat) return;
      
      const matNameLower = (mat.name || '').toLowerCase();
      const isYarn = mat.category === 'Yarn' || mat.unit === 'skeins' || matNameLower.includes('yarn') || matNameLower.includes('moosake') || matNameLower.includes('mooaske');
      
      let amountToAdd = rm.quantity || 0;
      
      if (isYarn) {
        let grams = 0;
        if (recipeNameLower.includes('chelsea mini') || recipeNameLower.includes('mini')) {
          grams = 200;
        } else if (recipeNameLower.includes('double')) {
          grams = 1200;
        } else if (recipeNameLower.includes('chelsea')) {
          grams = 600;
        } else if (recipeNameLower.includes('clutch') || recipeNameLower.includes('sam')) {
          grams = 400; // Sam clutch takes 400 grams
        } else {
          grams = (rm.quantity || 1) * 400; // default fallback assumption
        }
        
        let gramsPerSkein = mat.gramsPerUnit || 400;
        if (!mat.gramsPerUnit) {
          if (matNameLower.includes('leopard') || matNameLower.includes('lepard') || matNameLower.includes('800g')) {
            gramsPerSkein = 800;
          } else if (matNameLower.includes('burgundy') || matNameLower.includes('burgandy') || matNameLower.includes('400g')) {
            gramsPerSkein = 400;
          } else if (matNameLower.includes('moosake') || matNameLower.includes('mooaske') || matNameLower.includes('200g')) {
            gramsPerSkein = 200;
          }
        }
        
        amountToAdd = grams / gramsPerSkein;
      }
      
      const current = committedMap.get(rm.materialId) || 0;
      committedMap.set(rm.materialId, current + amountToAdd);
    });
  });
  
  return committedMap;
}

export function findMaterial(materials: Material[] | undefined | null, idOrName: string | undefined): Material | undefined {
  if (!Array.isArray(materials) || !idOrName) return undefined;
  const clean = String(idOrName).trim();
  if (!clean) return undefined;

  // 1. Direct ID match
  const byId = materials.find(m => m && m.id === clean);
  if (byId) return byId;

  // 2. Exact case-insensitive name match
  const cleanLower = clean.toLowerCase();
  const byName = materials.find(m => m && m.name && m.name.trim().toLowerCase() === cleanLower);
  if (byName) return byName;

  return undefined;
}

export function normalizeRecipes(raw: any[], availableMaterials?: Material[]): Recipe[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(r => {
      if (!r || typeof r !== 'object') return false;
      if (isDemoRecipe(r)) return false;
      const id = r.id ? String(r.id).trim() : '';
      const name = r.name || r['Recipe Name'] || r['Bag Name'] || r['Bag Model Name'] || '';
      if ((!id || id === 'null') && (!name || String(name).trim() === '' || String(name).trim().toLowerCase() === 'null')) {
        return false;
      }
      return true;
    })
    .map(r => {
      // Extract price safely from multiple possible keys (retailPrice, Retail Price, price, Price, etc.)
      const rawPrice = r.retailPrice !== undefined && r.retailPrice !== null && r.retailPrice !== '' 
        ? r.retailPrice 
        : (r['Retail Price'] ?? r['RetailPrice'] ?? r.price ?? r['Price'] ?? r.retail_price ?? r['Retail_Price'] ?? r['Suggested Price'] ?? r.suggestedPrice ?? 0);
      
      let cleanPrice = typeof rawPrice === 'number' 
        ? rawPrice 
        : parseFloat(String(rawPrice).replace(/[^0-9.-]+/g, '')) || 0;

      const isHidden = Boolean(
        r.isHidden === true || 
        r.isHidden === 'true' || 
        r.hidden === true || 
        r.hidden === 'true' || 
        r.archived === true || 
        r.archived === 'true' || 
        String(r.status || '').toLowerCase() === 'hidden' || 
        String(r.status || '').toLowerCase() === 'archived'
      );

      const isLocked = Boolean(
        r.isLocked === true ||
        r.isLocked === 'true' ||
        r.locked === true ||
        r.locked === 'true'
      );

      // Parse materials if stored as JSON string or raw array
      let rawMats: any[] = [];
      if (typeof r.materials === 'string') {
        try {
          const jsonPart = r.materials.includes(' |JSON| ') ? r.materials.split(' |JSON| ')[1] : r.materials;
          rawMats = JSON.parse(jsonPart);
        } catch (e) {
          rawMats = [];
        }
      } else if (Array.isArray(r.materials)) {
        rawMats = r.materials;
      }

      const mats: RecipeMaterial[] = rawMats.map((rm: any) => {
        const rawQ = rm.quantity !== undefined && rm.quantity !== null && rm.quantity !== ''
          ? rm.quantity
          : (rm['Quantity'] ?? rm.qty ?? rm['Qty'] ?? 1);
        
        const quantity = typeof rawQ === 'number'
          ? rawQ
          : parseFloat(String(rawQ).replace(/[^0-9.-]+/g, '')) || 1;

        let matId = String(rm.materialId || rm.id || rm['Material ID'] || rm.material || '').trim();
        
        // If matId matches a material name in available materials, resolve to its ID
        if (availableMaterials && availableMaterials.length > 0) {
          const found = findMaterial(availableMaterials, matId);
          if (found) {
            matId = found.id;
          }
        }

        return {
          materialId: matId,
          quantity,
          roleName: rm.roleName || rm.role || rm['Role Name'] || rm['Role'] || undefined
        };
      }).filter(m => m.materialId);

      // Consolidate duplicate materials: if the exact same material appears multiple times, merge them into 1 line item
      const consolidatedMatsMap = new Map<string, RecipeMaterial>();
      mats.forEach(m => {
        const key = `${m.materialId}__${m.roleName || ''}`;
        if (consolidatedMatsMap.has(key)) {
          const existing = consolidatedMatsMap.get(key)!;
          existing.quantity = Math.round((existing.quantity + m.quantity) * 100) / 100;
        } else {
          consolidatedMatsMap.set(key, { ...m });
        }
      });
      const finalMats = Array.from(consolidatedMatsMap.values());

      let colorwayImgs: Record<string, string> | undefined = undefined;
      if (r.colorwayImages) {
        if (typeof r.colorwayImages === 'string') {
          try {
            colorwayImgs = JSON.parse(r.colorwayImages);
          } catch (e) {
            colorwayImgs = undefined;
          }
        } else if (typeof r.colorwayImages === 'object') {
          colorwayImgs = r.colorwayImages;
        }
      } else if (r['Colorway Images'] || r['colorway_images']) {
        const rawCw = r['Colorway Images'] || r['colorway_images'];
        if (typeof rawCw === 'string') {
          try {
            colorwayImgs = JSON.parse(rawCw);
          } catch (e) {
            colorwayImgs = undefined;
          }
        }
      }

      let galleryImgs: string[] | undefined = undefined;
      const rawGallery = r.galleryImages ?? r['Gallery Images'] ?? r['gallery_images'];
      if (Array.isArray(rawGallery)) {
        galleryImgs = rawGallery;
      } else if (typeof rawGallery === 'string') {
        try {
          galleryImgs = JSON.parse(rawGallery);
        } catch (e) {
          galleryImgs = [rawGallery];
        }
      }

      // Parse alternate recipes / yarn variants
      let variants: any[] | undefined = undefined;
      if (Array.isArray(r.yarnVariants)) {
        variants = r.yarnVariants;
      } else if (typeof r.yarnVariants === 'string') {
        try {
          variants = JSON.parse(r.yarnVariants);
        } catch (e) {
          variants = undefined;
        }
      } else if (r['Yarn Variants'] || r['yarn_variants']) {
        const rawVar = r['Yarn Variants'] || r['yarn_variants'];
        if (typeof rawVar === 'string') {
          try {
            variants = JSON.parse(rawVar);
          } catch (e) {
            variants = undefined;
          }
        } else if (Array.isArray(rawVar)) {
          variants = rawVar;
        }
      }

      let recipeName = String(r.name || r['Bag Model Name'] || r['Model Name'] || 'Untitled Recipe').trim();
      const lower = recipeName.toLowerCase();
      
      let baseYarnQty = finalMats.reduce((sum, m) => sum + m.quantity, 0);
      if (baseYarnQty === 0) {
        baseYarnQty = 1;
      }


      let finalCoverImg = r.imageUrl || r['Image URL'] || r['imageUrl'] || r.image || r['Cover Image'] || undefined;
      if (typeof finalCoverImg === 'string') {
        finalCoverImg = cleanImageUrl(finalCoverImg) || undefined;
      }
      let finalGalleryImgs = Array.isArray(galleryImgs) ? galleryImgs.map(img => cleanImageUrl(img)).filter(img => Boolean(img)) : undefined;

      let finalColorwayImgs: Record<string, string> | undefined = undefined;
      if (colorwayImgs) {
        finalColorwayImgs = {};
        for (const [k, v] of Object.entries(colorwayImgs)) {
          const clean = typeof v === 'string' ? cleanImageUrl(v) : undefined;
          if (clean) finalColorwayImgs[k] = clean;
        }
        if (Object.keys(finalColorwayImgs).length === 0) {
          finalColorwayImgs = undefined;
        }
      }

      let cleanNotes = String(r.notes || r['Notes'] || '').trim();
      if (cleanNotes === '[]' || cleanNotes === '{}' || cleanNotes === 'null' || cleanNotes === 'undefined') {
        cleanNotes = '';
      }

      return {
        id: String(r.id || `r${Date.now()}_${Math.random().toString(36).substr(2, 4)}`),
        name: recipeName,
        retailPrice: cleanPrice,
        materials: finalMats,
        notes: cleanNotes,
        isHidden,
        isLocked,
        imageUrl: finalCoverImg,
        colorwayImages: finalColorwayImgs,
        galleryImages: finalGalleryImgs && finalGalleryImgs.length > 0 ? finalGalleryImgs : undefined,
        yarnVariants: variants,
      };
    });
}

export function normalizeOrders(raw: any[]): Order[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(o => {
      if (!o || typeof o !== 'object') return false;
      if (isDemoOrder(o)) return false;
      
      const rawId = o.id ? String(o.id).trim() : '';
      const rawCustomer = o.customerName || o['Customer Name'] || o.customer || '';
      const rawRecipe = o.recipeId || o['Recipe ID'] || o['recipe_id'] || '';
      
      const isNullOrEmpty = (val: any) => !val || String(val).trim() === '' || String(val).trim().toLowerCase() === 'null' || String(val).trim().toLowerCase() === 'undefined';
      
      // If row has no ID, no customer name, and no recipe ID, it is a blank/ghost row in Google Sheets
      if (isNullOrEmpty(rawId) && isNullOrEmpty(rawCustomer) && isNullOrEmpty(rawRecipe)) {
        return false;
      }
      
      // If customer is empty/null/default 'Customer' AND recipeId is empty/null, reject as blank
      if (isNullOrEmpty(rawCustomer) && isNullOrEmpty(rawRecipe)) {
        return false;
      }

      if (rawCustomer && String(rawCustomer).trim().toLowerCase() === 'customer' && isNullOrEmpty(rawRecipe) && (!rawId || rawId.startsWith('o1787'))) {
        return false;
      }

      return true;
    })
    .map(o => {
      let rawDate = String(o.date || o['Date'] || new Date().toISOString().split('T')[0]);
      if (rawDate.includes('T')) {
        rawDate = rawDate.split('T')[0];
      }

      let yarnColorNameVal = o.yarnColorName || o['Yarn Color'] || o.color || o['Color'] || undefined;
      let actualMaterialsVal = o.actualMaterials;
      let notesVal = o.notes || o['Notes'] || undefined;
      let sourceVal = o.source || (o.customerContact ? 'online' : 'manual');
      let yarnTypeVal = o.yarnType || o['Yarn Type'] || undefined;
      let rawCustomPrice = o.customPrice !== undefined && o.customPrice !== null && o.customPrice !== ''
        ? o.customPrice
        : (o['Custom Price'] ?? o['CustomPrice'] ?? o['Price Charged'] ?? o['Total Price'] ?? undefined);
      let rawAppliedPrem = o.appliedPremium !== undefined && o.appliedPremium !== null && o.appliedPremium !== ''
        ? o.appliedPremium
        : (o['Applied Premium'] ?? o['Yarn Premium'] ?? undefined);

      // Detection of shifted headers (if GAS script inserted yarnColorName but data wasn't shifted)
      if (typeof yarnColorNameVal === 'string' && (yarnColorNameVal.startsWith('[') || yarnColorNameVal.includes('materialId'))) {
        rawAppliedPrem = rawCustomPrice;
        rawCustomPrice = yarnTypeVal;
        yarnTypeVal = sourceVal;
        sourceVal = notesVal;
        notesVal = actualMaterialsVal;
        actualMaterialsVal = yarnColorNameVal;
        yarnColorNameVal = undefined; 
      }
      
      if (typeof notesVal === 'object' && Array.isArray(notesVal)) {
        actualMaterialsVal = notesVal;
        notesVal = undefined;
      }
      if (typeof yarnColorNameVal === 'object' && Array.isArray(yarnColorNameVal)) {
        actualMaterialsVal = yarnColorNameVal;
        yarnColorNameVal = undefined;
      }

      let actualMats: RecipeMaterial[] = [];
      if (typeof actualMaterialsVal === 'string') {
        try {
          const jsonPart = actualMaterialsVal.includes(' |JSON| ') ? actualMaterialsVal.split(' |JSON| ')[1] : actualMaterialsVal;
          actualMats = JSON.parse(jsonPart);
        } catch (e) {
          actualMats = [];
        }
      } else if (Array.isArray(actualMaterialsVal)) {
        actualMats = actualMaterialsVal;
      }

      const cleanCustomPrice = rawCustomPrice !== undefined ? (typeof rawCustomPrice === 'number' ? rawCustomPrice : parseFloat(String(rawCustomPrice).replace(/[^0-9.-]+/g, '')) || undefined) : undefined;
      const cleanAppliedPrem = rawAppliedPrem !== undefined ? (typeof rawAppliedPrem === 'number' ? rawAppliedPrem : parseFloat(String(rawAppliedPrem).replace(/[^0-9.-]+/g, '')) || undefined) : undefined;

      const rawStatusStr = String(o.status || o['Status'] || 'Placed').trim();
      let cleanStatus: OrderStatus = 'Placed';
      const normalizedStatus = rawStatusStr.toLowerCase();
      if (normalizedStatus === 'in progress' || normalizedStatus === 'crocheting') {
        cleanStatus = 'Crocheting';
      } else if (normalizedStatus === 'completed') {
        cleanStatus = 'Unpaid & Complete';
      } else if (normalizedStatus === 'paid & complete' || normalizedStatus === 'paid and complete') {
        cleanStatus = 'Paid & Complete';
      } else if (normalizedStatus === 'unpaid & complete' || normalizedStatus === 'unpaid and complete' || normalizedStatus === 'unpaid complete') {
        cleanStatus = 'Unpaid & Complete';
      } else {
        cleanStatus = 'Placed';
      }

      const fallbackId = `o_${rawDate}_${String(o.customerName || '').replace(/[^a-zA-Z0-9]/g, '')}_${String(o.recipeId || '')}`;
      return {
        id: String(o.id || o['Order ID'] || o['order_id'] || fallbackId),
        recipeId: String(o.recipeId || o['Recipe ID'] || o['recipe_id'] || ''),
        status: cleanStatus,
        date: rawDate,
        customerName: String(o.customerName || o['Customer Name'] || o.customer || 'Customer'),
        customerContact: o.customerContact || o['Customer Contact'] || o.contact || o['Contact'] || undefined,
        customerEmail: o.customerEmail || o['Customer Email'] || o['Email'] || o.email || undefined,
        shippingAddress: o.shippingAddress || o['Shipping Address'] || o['Address'] || o.address || undefined,
        yarnColorName: typeof yarnColorNameVal === 'object' ? '' : yarnColorNameVal,
        yarnType: typeof yarnTypeVal === 'object' ? '' : yarnTypeVal,
        customPrice: cleanCustomPrice,
        appliedPremium: cleanAppliedPrem,
        actualMaterials: actualMats,
        notes: typeof notesVal === 'object' ? JSON.stringify(notesVal) : String(notesVal || ''),
        source: (sourceVal || (o.customerContact ? 'online' : 'manual')) as 'online' | 'manual'
      };
    });
}

export function normalizeCustomers(raw: any[]): Customer[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(c => c && typeof c === 'object' && (c.name || c['Customer Name'] || c.customerName))
    .map(c => {
      const id = String(c.id || c['Customer ID'] || `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
      const name = String(c.name || c['Customer Name'] || c.customerName || 'Customer').trim();
      const email = c.email || c['Email'] || c.customerEmail || undefined;
      const phone = c.phone || c['Phone'] || c.phoneNumber || undefined;
      const instagram = c.instagram || c['Instagram'] || c.instagramHandle || undefined;
      const shippingAddress = String(c.shippingAddress || c['Shipping Address'] || c.address || c['Address'] || '').trim();
      const addressLine1 = c.addressLine1 || c['Address Line 1'] || undefined;
      const addressLine2 = c.addressLine2 || c['Address Line 2'] || undefined;
      const city = c.city || c['City'] || undefined;
      const state = c.state || c['State'] || undefined;
      const postalCode = c.postalCode || c['Postal Code'] || c.zip || c['ZIP'] || undefined;
      const country = c.country || c['Country'] || 'USA';
      const notes = typeof c.notes === 'string' ? c.notes : (c['Notes'] || undefined);
      const tags = Array.isArray(c.tags) ? c.tags : (c['Tags'] ? String(c['Tags']).split(',').map(t => t.trim()).filter(Boolean) : []);
      const createdAt = String(c.createdAt || c['Created At'] || new Date().toISOString());
      const updatedAt = c.updatedAt ? String(c.updatedAt) : undefined;

      return {
        id,
        name,
        email: email ? String(email).trim() : undefined,
        phone: phone ? String(phone).trim() : undefined,
        instagram: instagram ? String(instagram).trim().replace(/^@/, '') : undefined,
        shippingAddress,
        addressLine1,
        addressLine2,
        city,
        state,
        postalCode,
        country,
        notes,
        tags,
        createdAt,
        updatedAt
      };
    });
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [paymentLink, setPaymentLink] = useState<string>(() => {
    return localStorage.getItem('hc_payment_link') || "";
  });
  
  const [acceptOnlinePayments, setAcceptOnlinePaymentsState] = useState<boolean>(() => {
    return localStorage.getItem('hc_accept_online_payments') !== 'false';
  });

  const setAcceptOnlinePayments = (enabled: boolean) => {
    setAcceptOnlinePaymentsState(enabled);
    localStorage.setItem('hc_accept_online_payments', enabled.toString());
  };
  
  const [emailTemplatePlaced, setEmailTemplatePlaced] = useState<string>(() => {
    return localStorage.getItem('hc_email_placed') || `Hi {{customerName}},\n\nWe have received your order for the handcrafted {{recipeName}} (Color/Yarn: {{yarnColor}})!\n\nOrder ID: #{{orderId}}\n\nWe will reach out with another update as soon as we start crocheting your bag. Thank you so much for your support!\n\nBest,\nHook & Chain`;
  });
  
  const [emailTemplateCrocheting, setEmailTemplateCrocheting] = useState<string>(() => {
    return localStorage.getItem('hc_email_crocheting') || `Hi {{customerName}},\n\nGreat news! We have officially started crocheting your custom handcrafted bag:\n• Bag Model: {{recipeName}}\n• Color / Yarn: {{yarnColor}}\n• Order ID: #{{orderId}}\n\nWe take great care in handcrafting every stitch to perfection. We will notify you as soon as your order is completed and ready!\n\nThank you so much for your support!`;
  });
  
  const [emailTemplateCompleted, setEmailTemplateCompleted] = useState<string>(() => {
    return localStorage.getItem('hc_email_completed') || `Hi {{customerName}},\n\nYour handcrafted {{recipeName}} is completely finished and ready for you!\n\nOrder ID: #{{orderId}}\n\nThank you so much for supporting our business. We hope you love your new bag!\n\nBest,\nHook & Chain`;
  });

  const [emailTemplateDelayed, setEmailTemplateDelayed] = useState<string>(() => {
    return localStorage.getItem('hc_email_delayed') || `Hi {{customerName}},\n\nWe wanted to give you a quick update on your handcrafted {{recipeName}} (Order ID: #{{orderId}}).\n\nWe are currently waiting on some special materials to arrive so we can craft your bag to perfection! This might add a slight delay, but rest assured your order is a top priority as soon as the materials land.\n\nThank you so much for your patience and support.\n\nBest,\nHook & Chain`;
  });

  useEffect(() => {
    localStorage.setItem('hc_email_completed', emailTemplateCompleted);
  }, [emailTemplateCompleted]);

  useEffect(() => {
    localStorage.setItem('hc_email_delayed', emailTemplateDelayed);
  }, [emailTemplateDelayed]);

  useEffect(() => {
    localStorage.setItem('hc_email_placed', emailTemplatePlaced);
  }, [emailTemplatePlaced]);
  
  useEffect(() => {
    localStorage.setItem('hc_email_crocheting', emailTemplateCrocheting);
  }, [emailTemplateCrocheting]);
  
  useEffect(() => {
    localStorage.setItem('hc_payment_link', paymentLink);
  }, [paymentLink]);

  // Owner Order Notification Email List (hookanchain@gmail.com, backup: robertavalos24@gmail.com)
  const [ownerNotificationEmails, setOwnerNotificationEmailsState] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('hc_owner_notification_emails');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const list = [...parsed];
          if (!list.some(e => e.toLowerCase() === 'hookanchain@gmail.com')) {
            list.unshift('hookanchain@gmail.com');
          }
          if (!list.some(e => e.toLowerCase() === 'robertavalos24@gmail.com')) {
            list.push('robertavalos24@gmail.com');
          }
          return list;
        }
      }
    } catch (e) {}
    return DEFAULT_OWNER_EMAILS;
  });

  const setOwnerNotificationEmails = (emails: string[]) => {
    const validEmails = emails.map(e => e.trim()).filter(Boolean);
    const finalEmails = validEmails.length > 0 ? validEmails : DEFAULT_OWNER_EMAILS;
    setOwnerNotificationEmailsState(finalEmails);
    localStorage.setItem('hc_owner_notification_emails', JSON.stringify(finalEmails));
  };

  const [isLoadingCloud, setIsLoadingCloud] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [deletedBrands, setDeletedBrands] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('hc_deleted_brands');
      if (saved) return JSON.parse(saved);
    } catch(e) {
      console.error(e);
    }
    return [];
  });

  // Google Sheets Direct OAuth & Drive Integration
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [googleSpreadsheetId, setGoogleSpreadsheetIdState] = useState<string>(() => {
    return localStorage.getItem('hc_google_spreadsheet_id') || '';
  });
  const [googleSpreadsheetUrl, setGoogleSpreadsheetUrl] = useState<string>(() => {
    return localStorage.getItem('hc_google_spreadsheet_url') || (localStorage.getItem('hc_google_spreadsheet_id') ? `https://docs.google.com/spreadsheets/d/${localStorage.getItem('hc_google_spreadsheet_id')}/edit` : '');
  });
  const [isSyncingGoogleSheets, setIsSyncingGoogleSheets] = useState<boolean>(false);
  const [googleSyncMessage, setGoogleSyncMessage] = useState<string | null>(null);

  // Firebase Cloud Database State & Operations
  const [isSyncingFirebase, setIsSyncingFirebase] = useState<boolean>(false);
  const [firebaseSyncMessage, setFirebaseSyncMessage] = useState<string | null>(null);

  const saveAllToFirebase = async (): Promise<{ success: boolean; message: string }> => {
    setIsSyncingFirebase(true);
    setFirebaseSyncMessage('Saving all records to Firebase Firestore...');
    try {
      const extraSettings = {
        customCategories,
        deletedBrands,
        paymentLink,
        acceptOnlinePayments,
        emailTemplatePlaced,
        emailTemplateCrocheting,
        emailTemplateCompleted,
        emailTemplateDelayed,
        autoSendCrochetEmail,
        hideSoldOutReadyMadeBags,
        ownerNotificationEmails,
        socialBrandConfig,
        adminPin,
        googleSpreadsheetId
      };

      const res = await pushToFirebase(
        materials,
        recipes,
        orders,
        vipSubscribers,
        socialPosts,
        extraSettings,
        customers
      );

      const msg = `Successfully saved everything to Firebase Cloud! (${res.materialsCount} materials, ${res.recipesCount} recipes, ${res.ordersCount} orders, ${res.customersCount || 0} clients, ${res.vipCount} subscribers, ${res.socialCount} posts)`;
      setFirebaseSyncMessage(msg);
      return { success: true, message: msg };
    } catch (err: any) {
      console.error('Firebase saveAll error:', err);
      const errMsg = `Firebase save error: ${err?.message || 'Unknown error'}`;
      setFirebaseSyncMessage(errMsg);
      return { success: false, message: errMsg };
    } finally {
      setIsSyncingFirebase(false);
    }
  };

  const loadAllFromFirebase = async (): Promise<{ success: boolean; message: string }> => {
    setIsSyncingFirebase(true);
    setFirebaseSyncMessage('Fetching data from Firebase Firestore...');
    try {
      const remote = await fetchFromFirebase();
      let importedCount = 0;

      if (remote.materials && remote.materials.length > 0) {
        const norm = normalizeMaterials(remote.materials);
        setMaterials(norm);
        importedCount += norm.length;
      }
      if (remote.recipes && remote.recipes.length > 0) {
        const norm = normalizeRecipes(remote.recipes, materials);
        setRecipes(norm);
        importedCount += norm.length;
      }
      if (remote.orders && remote.orders.length > 0) {
        const norm = normalizeOrders(remote.orders);
        setOrders(norm);
        importedCount += norm.length;
      }
      if (remote.customers && remote.customers.length > 0) {
        const norm = normalizeCustomers(remote.customers);
        setCustomers(norm);
        importedCount += norm.length;
      }
      if (remote.vipSubscribers && remote.vipSubscribers.length > 0) {
        setVipSubscribers(remote.vipSubscribers as VipSubscriber[]);
        importedCount += remote.vipSubscribers.length;
      }
      if (remote.socialPosts && remote.socialPosts.length > 0) {
        setSocialPosts(remote.socialPosts as SocialFeedPost[]);
        importedCount += remote.socialPosts.length;
      }
      if (remote.settings) {
        const s = remote.settings;
        if (s.customCategories && Array.isArray(s.customCategories)) {
          setCustomCategories(s.customCategories);
        }
        if (s.deletedBrands && Array.isArray(s.deletedBrands)) {
          setDeletedBrands(s.deletedBrands);
        }
        if (s.paymentLink) setPaymentLink(s.paymentLink);
        if (s.acceptOnlinePayments !== undefined) setAcceptOnlinePaymentsState(s.acceptOnlinePayments);
        if (s.emailTemplatePlaced) setEmailTemplatePlaced(s.emailTemplatePlaced);
        if (s.emailTemplateCrocheting) setEmailTemplateCrocheting(s.emailTemplateCrocheting);
        if (s.emailTemplateCompleted) setEmailTemplateCompleted(s.emailTemplateCompleted);
        if (s.emailTemplateDelayed) setEmailTemplateDelayed(s.emailTemplateDelayed);
        if (s.autoSendCrochetEmail !== undefined) setAutoSendCrochetEmailState(s.autoSendCrochetEmail);
        if (s.hideSoldOutReadyMadeBags !== undefined) setHideSoldOutReadyMadeBagsState(s.hideSoldOutReadyMadeBags);
        if (s.ownerNotificationEmails && Array.isArray(s.ownerNotificationEmails)) setOwnerNotificationEmailsState(s.ownerNotificationEmails);
        if (s.socialBrandConfig) setSocialBrandConfigState(s.socialBrandConfig);
        if (s.adminPin) setAdminPinState(s.adminPin);
      }

      const msg = `Successfully loaded ${importedCount} items from Firebase Cloud!`;
      setFirebaseSyncMessage(msg);
      return { success: true, message: msg };
    } catch (err: any) {
      console.error('Firebase loadAll error:', err);
      const errMsg = `Firebase load error: ${err?.message || 'Unknown error'}`;
      setFirebaseSyncMessage(errMsg);
      return { success: false, message: errMsg };
    } finally {
      setIsSyncingFirebase(false);
    }
  };

  // Initial cloud load from Firebase and real-time live synchronization across all devices
  useEffect(() => {
    initBagPhotoFirebaseSync();

    const initFirebaseData = async () => {
      try {
        const remote = await fetchFromFirebase();
        if (remote.materials && remote.materials.length > 0) {
          setMaterials(prev => {
            const remoteNormalized = normalizeMaterials(remote.materials);
            if (prev.length === 0) return remoteNormalized;
            // Overwrite existing with remote updates and append new ones
            const remoteMap = new Map(remoteNormalized.map(m => [m.id, m]));
            const merged = prev.map(m => remoteMap.get(m.id) || m);
            const prevIds = new Set(prev.map(m => m.id));
            const newFromRemote = remoteNormalized.filter(m => !prevIds.has(m.id));
            
            return [...merged, ...newFromRemote];

          });
        }

        if (remote.recipes && remote.recipes.length > 0) {
          setRecipes(prev => {
            const remoteNormalized = normalizeRecipes(remote.recipes, materials);
            if (prev.length === 0) return remoteNormalized;
            const remoteMap = new Map(remoteNormalized.map(r => [r.id, r]));
            const merged = prev.map(r => remoteMap.get(r.id) || r);
            const prevIds = new Set(prev.map(r => r.id));
            const newFromRemote = remoteNormalized.filter(r => !prevIds.has(r.id));
            
            return [...merged, ...newFromRemote];

          });
        }

        if (remote.orders && remote.orders.length > 0) {
          setOrders(prev => {
            const remoteNormalized = normalizeOrders(remote.orders);
            if (prev.length === 0) return remoteNormalized;
            const remoteMap = new Map(remoteNormalized.map(o => [o.id, o]));
            const merged = prev.map(o => remoteMap.get(o.id) || o);
            const prevIds = new Set(prev.map(o => o.id));
            const newFromRemote = remoteNormalized.filter(o => !prevIds.has(o.id));
            
            return [...merged, ...newFromRemote];

          });
        }

        if (remote.vipSubscribers && remote.vipSubscribers.length > 0) {
          setVipSubscribers(prev => {
            const remoteVip = remote.vipSubscribers as VipSubscriber[];
            if (prev.length === 0) return remoteVip;
            const remoteMap = new Map(remoteVip.map(v => [v.id, v]));
            const merged = prev.map(v => remoteMap.get(v.id) || v);
            const prevIds = new Set(prev.map(v => v.id));
            const newFromRemote = remoteVip.filter(v => !prevIds.has(v.id));
            
            return [...merged, ...newFromRemote];

          });
        }

        if (remote.socialPosts && remote.socialPosts.length > 0) {
          setSocialPosts(prev => {
            const remoteSocial = remote.socialPosts as SocialFeedPost[];
            if (prev.length === 0) return remoteSocial;
            const remoteMap = new Map(remoteSocial.map(s => [s.id, s]));
            const merged = prev.map(s => remoteMap.get(s.id) || s);
            const prevIds = new Set(prev.map(s => s.id));
            const newFromRemote = remoteSocial.filter(s => !prevIds.has(s.id));
            
            return [...merged, ...newFromRemote];

          });
        }

        if (remote.bagPhotos) {
          syncBagPhotosFromRemote(remote.bagPhotos);
        }
      } catch (e) {
        console.warn('Initial Firebase check notice:', e);
      }
    };

    initFirebaseData();

    // Subscribe to live changes so any visitor / device sees updates in real time
    const unsubscribeLive = subscribeToFirebase({
      onMaterials: (remoteMats) => {
        if (remoteMats && remoteMats.length > 0) {
          setMaterials(prev => {
            const normalized = normalizeMaterials(remoteMats);
            const remoteMap = new Map(normalized.map(m => [m.id, m]));
            const merged = prev.map(m => remoteMap.get(m.id) || m);
            const prevIds = new Set(prev.map(m => m.id));
            const newFromRemote = normalized.filter(m => !prevIds.has(m.id));
            
            return [...merged, ...newFromRemote];

          });
        }
      },
      onRecipes: (remoteRecs) => {
        if (remoteRecs && remoteRecs.length > 0) {
          setRecipes(prev => {
            const normalized = normalizeRecipes(remoteRecs, materials);
            const remoteMap = new Map(normalized.map(r => [r.id, r]));
            const merged = prev.map(r => remoteMap.get(r.id) || r);
            const prevIds = new Set(prev.map(r => r.id));
            const newFromRemote = normalized.filter(r => !prevIds.has(r.id));
            
            return [...merged, ...newFromRemote];

          });
        }
      },
      onOrders: (remoteOrds) => {
        if (remoteOrds && remoteOrds.length > 0) {
          setOrders(prev => {
            const normalized = normalizeOrders(remoteOrds);
            const remoteMap = new Map(normalized.map(o => [o.id, o]));
            const merged = prev.map(o => remoteMap.get(o.id) || o);
            const prevIds = new Set(prev.map(o => o.id));
            const newFromRemote = normalized.filter(o => !prevIds.has(o.id));
            
            return [...merged, ...newFromRemote];

          });
        }
      },
      onCustomers: (remoteCusts) => {
        if (remoteCusts && remoteCusts.length > 0) {
          setCustomers(prev => {
            const normalized = normalizeCustomers(remoteCusts);
            const remoteMap = new Map(normalized.map(c => [c.id, c]));
            const merged = prev.map(c => remoteMap.get(c.id) || c);
            const prevIds = new Set(prev.map(c => c.id));
            const newFromRemote = normalized.filter(c => !prevIds.has(c.id));
            
            return [...merged, ...newFromRemote];

          });
        }
      },
      onVipSubscribers: (remoteVips) => {
        if (remoteVips && remoteVips.length > 0) {
          setVipSubscribers(prev => {
            const remoteMap = new Map(remoteVips.map((v: any) => [v.id, v]));
            const merged = prev.map(v => remoteMap.get(v.id) || v);
            const prevIds = new Set(prev.map(v => v.id));
            const newFromRemote = remoteVips.filter((v: any) => !prevIds.has(v.id));
            
            return [...merged, ...newFromRemote];

          });
        }
      },
      onSocialPosts: (remotePosts) => {
        if (remotePosts && remotePosts.length > 0) {
          setSocialPosts(prev => {
            const remoteMap = new Map(remotePosts.map((s: any) => [s.id, s]));
            const merged = prev.map(s => remoteMap.get(s.id) || s);
            const prevIds = new Set(prev.map(s => s.id));
            const newFromRemote = remotePosts.filter((s: any) => !prevIds.has(s.id));
            
            return [...merged, ...newFromRemote];

          });
        }
      },
      onBagPhotos: (photos) => {
        if (photos) {
          syncBagPhotosFromRemote(photos);
        }
      }
    });

    return () => {
      if (typeof unsubscribeLive === 'function') {
        unsubscribeLive();
      }
    };
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setGoogleToken(token);
      },
      () => {
        setGoogleUser(null);
        setGoogleToken(null);
      }
    );
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  const setGoogleSpreadsheetId = (id: string) => {
    const cleanId = id.trim().replace(/^https:\/\/docs\.google\.com\/spreadsheets\/d\//, '').split('/')[0];
    setGoogleSpreadsheetIdState(cleanId);
    if (cleanId) {
      localStorage.setItem('hc_google_spreadsheet_id', cleanId);
      const url = `https://docs.google.com/spreadsheets/d/${cleanId}/edit`;
      setGoogleSpreadsheetUrl(url);
      localStorage.setItem('hc_google_spreadsheet_url', url);
    } else {
      localStorage.removeItem('hc_google_spreadsheet_id');
      localStorage.removeItem('hc_google_spreadsheet_url');
      setGoogleSpreadsheetUrl('');
    }
  };

  // Admin PIN & Access Control
  const [adminPin, setAdminPinState] = useState<string>(() => {
    return localStorage.getItem('hc_admin_pin') || '1234';
  });
  const [isAdminAuthenticated, setIsAdminAuthenticatedState] = useState<boolean>(() => {
    return localStorage.getItem('hc_admin_authenticated') === 'true';
  });
  const [isAdminModalOpen, setIsAdminModalOpen] = useState<boolean>(false);

  const setAdminPin = useCallback((newPin: string) => {
    const clean = newPin.trim() || '1234';
    setAdminPinState(clean);
    localStorage.setItem('hc_admin_pin', clean);
  }, []);

  const setIsAdminAuthenticated = useCallback((auth: boolean) => {
    setIsAdminAuthenticatedState(auth);
    if (auth) {
      localStorage.setItem('hc_admin_authenticated', 'true');
    } else {
      localStorage.removeItem('hc_admin_authenticated');
    }
  }, []);

  const loginAdmin = useCallback((enteredPin: string): boolean => {
    if (enteredPin === adminPin || (adminPin === '' && enteredPin === '1234')) {
      setIsAdminAuthenticated(true);
      setIsAdminModalOpen(false);
      return true;
    }
    return false;
  }, [adminPin, setIsAdminAuthenticated]);

  const logoutAdmin = useCallback(() => {
    setIsAdminAuthenticated(false);
  }, [setIsAdminAuthenticated]);

  const openAdminModal = useCallback(() => setIsAdminModalOpen(true), []);
  const closeAdminModal = useCallback(() => setIsAdminModalOpen(false), []);

  const connectGoogleAccount = async () => {
    try {
      const result = await googleSignIn();
      if (result) {
        setGoogleUser(result.user);
        setGoogleToken(result.accessToken);
        setCachedAccessToken(result.accessToken);

        if (!googleSpreadsheetId) {
          try {
            const created = await createDatabaseSpreadsheet(result.accessToken);
            setGoogleSpreadsheetId(created.id);
            await pushFullDatabaseToSpreadsheet(result.accessToken, created.id, {
              materials,
              recipes,
              orders,
              vipSubscribers,
              socialPosts
            });
            setGoogleSyncMessage('Connected Google Account & created database sheet in your Drive!');
          } catch (e: any) {
            console.warn('Auto-create spreadsheet note:', e);
          }
        }
      }
    } catch (err: any) {
      console.error('Google Sign In Error:', err);
      throw err;
    }
  };

  const disconnectGoogleAccount = async () => {
    await firebaseLogout();
    setGoogleUser(null);
    setGoogleToken(null);
    setCachedAccessToken(null);
  };

  const createOrConnectSpreadsheet = async (existingId?: string): Promise<{ success: boolean; url?: string; message: string }> => {
    let token = googleToken;
    if (!token) {
      try {
        const result = await googleSignIn();
        if (result) {
          token = result.accessToken;
          setGoogleUser(result.user);
          setGoogleToken(result.accessToken);
        }
      } catch (err: any) {
        return { success: false, message: 'Google Authentication required to link Google Sheets.' };
      }
    }

    if (!token) {
      return { success: false, message: 'Could not acquire Google OAuth credentials.' };
    }

    setIsSyncingGoogleSheets(true);
    try {
      if (existingId && existingId.trim()) {
        const cleanId = existingId.trim().replace(/^https:\/\/docs\.google\.com\/spreadsheets\/d\//, '').split('/')[0];
        await ensureSpreadsheetStructure(token, cleanId);
        setGoogleSpreadsheetId(cleanId);
        await pushFullDatabaseToSpreadsheet(token, cleanId, {
          materials,
          recipes,
          orders,
          vipSubscribers,
          socialPosts
        });
        const url = `https://docs.google.com/spreadsheets/d/${cleanId}/edit`;
        setGoogleSyncMessage('Linked spreadsheet and synced all database tables!');
        return { success: true, url, message: 'Successfully linked and initialized Google Spreadsheet.' };
      } else {
        const created = await createDatabaseSpreadsheet(token);
        setGoogleSpreadsheetId(created.id);
        await pushFullDatabaseToSpreadsheet(token, created.id, {
          materials,
          recipes,
          orders,
          vipSubscribers,
          socialPosts
        });
        setGoogleSyncMessage('Created new spreadsheet in Google Drive and saved all data!');
        return { success: true, url: created.url, message: 'Created and initialized new Google Spreadsheet in your Google Drive.' };
      }
    } catch (e: any) {
      console.error('Error creating/connecting spreadsheet:', e);
      return { success: false, message: e?.message || 'Failed to setup Google Spreadsheet.' };
    } finally {
      setIsSyncingGoogleSheets(false);
    }
  };

  const syncEverythingToGoogleSheets = async (): Promise<{ success: boolean; message: string }> => {
    let token = googleToken;
    if (!token) {
      try {
        const result = await googleSignIn();
        if (result) {
          token = result.accessToken;
          setGoogleUser(result.user);
          setGoogleToken(result.accessToken);
        }
      } catch {
        return { success: false, message: 'Please sign in with Google to sync directly to Google Sheets.' };
      }
    }

    if (!token || !googleSpreadsheetId) {
      return { success: false, message: 'No Google Spreadsheet linked. Please create or link a sheet.' };
    }

    setIsSyncingGoogleSheets(true);
    try {
      const res = await pushFullDatabaseToSpreadsheet(token, googleSpreadsheetId, {
        materials,
        recipes,
        orders,
        vipSubscribers,
        socialPosts
      });
      setGoogleSyncMessage(res.message);
      return res;
    } catch (e: any) {
      return { success: false, message: e?.message || 'Failed to sync to Google Sheets' };
    } finally {
      setIsSyncingGoogleSheets(false);
    }
  };

  const saveToDirectGoogleSheets = (sheetName: keyof typeof SHEET_CONFIG, id: string, rowValues: any[]) => {
    if (googleToken && googleSpreadsheetId) {
      upsertRowInSheet(googleToken, googleSpreadsheetId, sheetName, id, rowValues).catch(err => {
        console.warn(`Direct Sheets auto-save notice for ${sheetName}:`, err);
      });
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem('hc_deleted_brands', JSON.stringify(deletedBrands));
    } catch(e) {
      console.warn('Failed to persist deletedBrands', e);
    }
  }, [deletedBrands]);

  const [customCategories, setCustomCategories] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('hc_custom_categories');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [autoSendCrochetEmail, setAutoSendCrochetEmailState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('hc_auto_crochet_email');
      return saved !== null ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  });

  const [hideSoldOutReadyMadeBags, setHideSoldOutReadyMadeBagsState] = useState<boolean>(() => {
    try {
      return localStorage.getItem('hc_materials_hide_sold_out') === 'true';
    } catch {
      return false;
    }
  });

  // Mailing List List & Early Access Subscribers
  const [vipSubscribers, setVipSubscribers] = useState<VipSubscriber[]>(() => {
    try {
      const saved = localStorage.getItem('hc_vip_subscribers');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Failed to load VIP subscribers', e);
    }
    return [
      {
        id: 'vip-0',
        name: 'Robert Avalos',
        email: 'robertavalos24@gmail.com',
        phone: '210 241-4789',
        instagramHandle: '@robert_avalos',
        interests: ['all'],
        dateSubscribed: new Date().toISOString().split('T')[0],
        notes: 'Requested Beta Tester'
      },
      {
        id: 'vip-1',
        name: 'Sofia Ramirez',
        email: 'sofia.crochet@example.com',
        phone: '(555) 234-5678',
        instagramHandle: '@sofia_threads',
        interests: ['ready_made_drops', 'luxury_yarns'],
        dateSubscribed: '2026-08-20',
        notes: 'Loves chunky oat milk & gold sequins'
      },
      {
        id: 'vip-2',
        name: 'Chloe Bennett',
        email: 'chloe.b@example.com',
        phone: '(555) 876-5432',
        instagramHandle: '@chloeb_style',
        interests: ['all'],
        dateSubscribed: '2026-08-24',
        notes: 'Mailing List subscriber from TikTok'
      }
    ];
  });

  useEffect(() => {
    try {
      localStorage.setItem('hc_vip_subscribers', JSON.stringify(vipSubscribers));
    } catch (e) {
      console.warn('Failed to persist VIP subscribers', e);
    }
  }, [vipSubscribers]);

  const addVipSubscriber = (sub: Omit<VipSubscriber, 'id' | 'dateSubscribed'>) => {
    const normEmail = sub.email.trim().toLowerCase();
    const existingIndex = vipSubscribers.findIndex(s => s.email.trim().toLowerCase() === normEmail);
    
    if (existingIndex >= 0) {
      // Update existing
      const updated = [...vipSubscribers];
      const updatedItem: VipSubscriber = {
        ...updated[existingIndex],
        ...sub,
        interests: Array.from(new Set([...(updated[existingIndex].interests || []), ...(sub.interests || [])])) as any
      };
      updated[existingIndex] = updatedItem;
      setVipSubscribers(updated);
      saveFirebaseDoc('vipSubscribers', updatedItem.id, updatedItem);
      saveToDirectGoogleSheets('MailingList', updatedItem.id, formatMailingListSubscriberRow(updatedItem));
      return { success: true, message: "Welcome back! Your Mailing List preferences have been updated.", isNew: false };
    }

    const newSub: VipSubscriber = {
      ...sub,
      id: `vip_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      dateSubscribed: new Date().toISOString().split('T')[0]
    };
    setVipSubscribers(prev => [newSub, ...prev]);
    saveFirebaseDoc('vipSubscribers', newSub.id, newSub);
    saveToDirectGoogleSheets('MailingList', newSub.id, formatMailingListSubscriberRow(newSub));
    return { success: true, message: "You're on the Mailing List list! Look out for exclusive drop alerts.", isNew: true };
  };

  const removeVipSubscriber = (id: string) => {
    setVipSubscribers(prev => prev.filter(s => s.id !== id));
    deleteFirebaseDoc('vipSubscribers', id);
  };

  const clearAllVipSubscribers = () => {
    vipSubscribers.forEach(v => deleteFirebaseDoc('vipSubscribers', v.id));
    setVipSubscribers([]);
  };

  // Social Feed & Branding Configuration
  const [socialBrandConfig, setSocialBrandConfigState] = useState<{
    instagramHandle: string;
    tiktokHandle: string;
    instagramUrl: string;
    tiktokUrl: string;
    brandHashtag: string;
    instagramWidgetCode?: string;
    fallbackInstagramWidgetCode?: string;
    activeWidget?: 'primary' | 'fallback';
    customInstagramLinks?: string[];
  }>(() => {
    try {
      const saved = localStorage.getItem('hc_social_brand_config');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return {
      instagramHandle: '@hookandchain',
      tiktokHandle: '@hookandchain.crochet',
      instagramUrl: 'https://instagram.com',
      tiktokUrl: 'https://tiktok.com',
      brandHashtag: '#HookAndChain',
      instagramWidgetCode: '',
      fallbackInstagramWidgetCode: '',
      activeWidget: 'primary',
      customInstagramLinks: []
    };
  });

  useEffect(() => {
    try {
      localStorage.setItem('hc_social_brand_config', JSON.stringify(socialBrandConfig));
    } catch (e) {}
  }, [socialBrandConfig]);

  const updateSocialBrandConfig = (config: Partial<{
    instagramHandle: string;
    tiktokHandle: string;
    instagramUrl: string;
    tiktokUrl: string;
    brandHashtag: string;
    instagramWidgetCode?: string;
    fallbackInstagramWidgetCode?: string;
    activeWidget?: 'primary' | 'fallback';
    customInstagramLinks?: string[];
  }>) => {
    setSocialBrandConfigState(prev => {
      const updated = { ...prev, ...config };
      return updated;
    });
  };

  const isDemoSocialPost = (p: SocialFeedPost) => {
    if (!p) return true;
    if (['post-1', 'post-2', 'post-3', 'post-4', 'post-5', 'post-6'].includes(p.id)) return true;
    if (p.imageUrl && p.imageUrl.includes('unsplash.com')) return true;
    return false;
  };

  const [socialPosts, setSocialPosts] = useState<SocialFeedPost[]>(() => {
    try {
      const saved = localStorage.getItem('hc_social_posts');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(p => !isDemoSocialPost(p));
        }
      }
    } catch (e) {}
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem('hc_social_posts', JSON.stringify(socialPosts));
    } catch (e) {}
  }, [socialPosts]);

  const addSocialPost = (post: Omit<SocialFeedPost, 'id'>) => {
    const newPost: SocialFeedPost = {
      ...post,
      id: `post_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`
    };
    setSocialPosts(prev => [newPost, ...prev]);
    saveFirebaseDoc('socialPosts', newPost.id, newPost);
    saveToDirectGoogleSheets('SocialFeed', newPost.id, formatSocialPostRow(newPost));
  };

  const updateSocialPost = (id: string, updates: Partial<SocialFeedPost>) => {
    setSocialPosts(prev => prev.map(p => {
      if (p.id === id) {
        const updated = { ...p, ...updates };
        saveFirebaseDoc('socialPosts', id, updated);
        saveToDirectGoogleSheets('SocialFeed', id, formatSocialPostRow(updated));
        return updated;
      }
      return p;
    }));
  };

  const deleteSocialPost = (id: string) => {
    setSocialPosts(prev => prev.filter(p => p.id !== id));
    deleteFirebaseDoc('socialPosts', id);
  };

  const setAutoSendCrochetEmail = (enabled: boolean) => {
    setAutoSendCrochetEmailState(enabled);
    try {
      localStorage.setItem('hc_auto_crochet_email', JSON.stringify(enabled));
    } catch (e) {}
  };

  const setHideSoldOutReadyMadeBags = (enabled: boolean) => {
    setHideSoldOutReadyMadeBagsState(enabled);
    try {
      localStorage.setItem('hc_materials_hide_sold_out', String(enabled));
    } catch (e) {}
  };

  const [materials, setMaterials] = useState<Material[]>(() => {
    try {
      const saved = localStorage.getItem('hc_materials');
      if (saved) {
        const parsed = normalizeMaterials(JSON.parse(saved));
        return parsed.filter(m => !isDemoMaterial(m));
      }
    } catch (e) {
      console.warn('Error reading hc_materials from localStorage', e);
    }
    return [];
  });

  const [bagPatterns, setBagPatterns] = useState<BagPattern[]>(() => {
    try {
      const saved = localStorage.getItem('hc_bag_patterns');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn('Error reading hc_bag_patterns from localStorage', e);
    }
    return DEFAULT_BAG_PATTERNS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('hc_bag_patterns', JSON.stringify(bagPatterns));
    } catch (e) {
      console.warn('Failed to persist bagPatterns', e);
    }
  }, [bagPatterns]);

  const addBagPattern = (pattern: Omit<BagPattern, 'id'>) => {
    const newPattern: BagPattern = {
      ...pattern,
      id: `pattern_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      lastUpdated: new Date().toISOString()
    };
    setBagPatterns(prev => [newPattern, ...prev]);
    saveFirebaseDoc('bagPatterns', newPattern.id, newPattern);
  };

  const updateBagPattern = (id: string, updates: Partial<BagPattern>) => {
    setBagPatterns(prev => prev.map(p => {
      if (p.id === id) {
        const updated = { ...p, ...updates, lastUpdated: new Date().toISOString() };
        saveFirebaseDoc('bagPatterns', id, updated);
        return updated;
      }
      return p;
    }));
  };

  const deleteBagPattern = (id: string) => {
    setBagPatterns(prev => prev.filter(p => p.id !== id));
    deleteFirebaseDoc('bagPatterns', id);
  };

  const resetDefaultPatterns = () => {
    setBagPatterns(DEFAULT_BAG_PATTERNS);
    try {
      localStorage.setItem('hc_bag_patterns', JSON.stringify(DEFAULT_BAG_PATTERNS));
    } catch (e) {}
    DEFAULT_BAG_PATTERNS.forEach(p => {
      saveFirebaseDoc('bagPatterns', p.id, p);
    });
  };
  
  const [recipes, setRecipes] = useState<Recipe[]>(() => {
    try {
      const saved = localStorage.getItem('hc_recipes');
      const savedMats = localStorage.getItem('hc_materials');
      let matsForNorm: Material[] = [];
      if (savedMats) {
        try {
          matsForNorm = normalizeMaterials(JSON.parse(savedMats));
        } catch (e) {}
      }
      if (saved) {
        const parsed = normalizeRecipes(JSON.parse(saved), matsForNorm);
        return parsed.filter(r => !isDemoRecipe(r));
      }
    } catch (e) {
      console.warn('Error reading hc_recipes from localStorage', e);
    }
    return [];
  });
  
  const [orders, setOrders] = useState<Order[]>(() => {
    try {
      const saved = localStorage.getItem('hc_orders');
      if (saved) {
        const parsed = normalizeOrders(JSON.parse(saved));
        return parsed.filter(o => !isDemoOrder(o));
      }
    } catch (e) {
      console.warn('Error reading hc_orders from localStorage', e);
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem('hc_custom_categories', JSON.stringify(customCategories));
    } catch (e) {
      console.warn('Failed to persist customCategories', e);
    }
  }, [customCategories]);

  useEffect(() => {
    try {
      localStorage.setItem('hc_materials', JSON.stringify(materials));
    } catch (e) {
      console.warn('Failed to persist materials', e);
    }
  }, [materials]);

  useEffect(() => {
    try {
      localStorage.setItem('hc_recipes', JSON.stringify(recipes));
    } catch (e) {
      console.warn('Failed to persist recipes', e);
    }
  }, [recipes]);

  useEffect(() => {
    try {
      localStorage.setItem('hc_orders', JSON.stringify(orders));
    } catch (e) {
      console.warn('Failed to persist orders', e);
    }
  }, [orders]);




  const [customers, setCustomers] = useState<Customer[]>(() => {
    try {
      const saved = localStorage.getItem('hc_customers');
      if (saved) {
        return normalizeCustomers(JSON.parse(saved));
      }
    } catch (e) {
      console.warn('Error reading hc_customers from localStorage', e);
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem('hc_customers', JSON.stringify(customers));
    } catch (e) {
      console.warn('Failed to persist customers', e);
    }
  }, [customers]);

  useEffect(() => {
    // ONE-TIME CLEANUP of duplicate customers in Firebase
    if (customers.length > 0) {
      let hasDeletes = false;
      const seen = [];
      const toDelete = [];
      
      // Sort oldest first so we keep the oldest record
      const sorted = [...customers].sort((a,b) => new Date(a.createdAt||0).getTime() - new Date(b.createdAt||0).getTime());
      
      for (const c of sorted) {
        const name = c.name.toLowerCase().trim();
        const email = (c.email || '').toLowerCase().trim();
        const phone = (c.phone || '').toLowerCase().trim();
        
        let foundExisting = false;
        for (const ex of seen) {
          if (ex.name.toLowerCase().trim() === name) {
            let isDifferent = false;
            const exEmail = (ex.email || '').toLowerCase().trim();
            const exPhone = (ex.phone || '').toLowerCase().trim();
            if (email && exEmail && email !== exEmail) isDifferent = true;
            if (phone && exPhone && phone !== exPhone) isDifferent = true;
            
            if (!isDifferent) {
              foundExisting = true;
              break;
            }
          }
        }
        
        if (foundExisting) {
          toDelete.push(c.id);
        } else {
          seen.push(c);
        }
      }
      
      if (toDelete.length > 0) {
        console.log("Found duplicate customers to delete:", toDelete);
        toDelete.forEach(id => {
          deleteFirebaseDoc('customers', id).catch(e => console.error("Error deleting", e));
        });
        
        setCustomers(prev => prev.filter(c => !toDelete.includes(c.id)));
      }
    }
  }, [customers.length]);

  const addCustomer = (customerData: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>): Customer => {
    const newName = (customerData.name || 'New Client').trim();
    const newEmail = (customerData.email || '').trim().toLowerCase();
    const newPhone = (customerData.phone || '').trim().toLowerCase();

    // Check for duplicates
    const existingMatches = customers.filter(c => c.name.trim().toLowerCase() === newName.toLowerCase());
    
    let targetExisting: Customer | undefined = undefined;
    for (const ex of existingMatches) {
      const exEmail = (ex.email || '').trim().toLowerCase();
      const exPhone = (ex.phone || '').trim().toLowerCase();
      
      let isDifferent = false;
      if (newEmail && exEmail && newEmail !== exEmail) isDifferent = true;
      if (newPhone && exPhone && newPhone !== exPhone) isDifferent = true;
      
      if (!isDifferent) {
        targetExisting = ex;
        break;
      }
    }

    if (targetExisting) {
      // Merge and update
      const updated: Customer = {
        ...targetExisting,
        email: targetExisting.email || customerData.email,
        phone: targetExisting.phone || customerData.phone,
        instagram: targetExisting.instagram || customerData.instagram,
        shippingAddress: targetExisting.shippingAddress || customerData.shippingAddress,
        notes: targetExisting.notes || customerData.notes,
        tags: Array.from(new Set([...(targetExisting.tags || []), ...(customerData.tags || [])])),
        updatedAt: new Date().toISOString()
      };
      updateCustomer(targetExisting.id, updated);
      return updated;
    }

    // Otherwise create new
    const id = `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const now = new Date().toISOString();
    const newCustomer: Customer = {
      ...customerData,
      id,
      name: newName,
      shippingAddress: (customerData.shippingAddress || '').trim(),
      createdAt: now,
      updatedAt: now
    };

    setCustomers(prev => {
      const next = [newCustomer, ...prev];
      try {
        localStorage.setItem('hc_customers', JSON.stringify(next));
      } catch (e) {}
      return next;
    });

    saveFirebaseDoc('customers', id, newCustomer);
    return newCustomer;
  };

  const updateCustomer = (id: string, updates: Partial<Customer>) => {
    let updatedItem: Customer | null = null;
    setCustomers(prev => {
      const idx = prev.findIndex(c => c.id === id);
      if (idx === -1) return prev;
      updatedItem = { ...prev[idx], ...updates, updatedAt: new Date().toISOString() };
      const next = [...prev];
      next[idx] = updatedItem;
      try {
        localStorage.setItem('hc_customers', JSON.stringify(next));
      } catch (e) {}
      return next;
    });

    if (updatedItem) {
      saveFirebaseDoc('customers', id, updatedItem);
    }
  };

  const deleteCustomer = (id: string) => {
    setCustomers(prev => {
      const next = prev.filter(c => c.id !== id);
      try {
        localStorage.setItem('hc_customers', JSON.stringify(next));
      } catch (e) {}
      return next;
    });
    deleteFirebaseDoc('customers', id);
  };

  const syncCustomersFromOrders = (): { addedCount: number; updatedCount: number } => {
    let addedCount = 0;
    let updatedCount = 0;

    setCustomers(prev => {
      const currentList = [...prev];
      const now = new Date().toISOString();

      orders.forEach(order => {
        if (!order.customerName || order.customerName.trim() === '' || order.customerName.toLowerCase() === 'customer') return;

        const cleanName = order.customerName.trim();
        const contact = order.customerContact?.trim() || '';
        const email = order.customerEmail?.trim() || (contact.includes('@') ? contact : undefined);
        const phone = !contact.includes('@') && !contact.startsWith('@') && contact.length > 5 ? contact : undefined;
        const instagram = contact.startsWith('@') ? contact.replace(/^@/, '') : undefined;
        const shippingAddress = order.shippingAddress?.trim() || '';

        const existingIdx = currentList.findIndex(c => 
          (email && c.email && c.email.toLowerCase() === email.toLowerCase()) ||
          (c.name.toLowerCase() === cleanName.toLowerCase())
        );

        if (existingIdx >= 0) {
          const existing = currentList[existingIdx];
          let changed = false;
          const updates: Partial<Customer> = {};

          if (!existing.shippingAddress && shippingAddress) {
            updates.shippingAddress = shippingAddress;
            changed = true;
          }
          if (!existing.email && email) {
            updates.email = email;
            changed = true;
          }
          if (!existing.phone && phone) {
            updates.phone = phone;
            changed = true;
          }
          if (!existing.instagram && instagram) {
            updates.instagram = instagram;
            changed = true;
          }

          if (changed) {
            const updated = { ...existing, ...updates, updatedAt: now };
            currentList[existingIdx] = updated;
            saveFirebaseDoc('customers', updated.id, updated);
            updatedCount++;
          }
        } else {
          const newCust: Customer = {
            id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            name: cleanName,
            email,
            phone,
            instagram,
            shippingAddress,
            notes: order.notes ? `Created from order: ${order.notes.slice(0, 100)}` : undefined,
            tags: ['From Orders'],
            createdAt: order.date || now,
            updatedAt: now
          };
          currentList.unshift(newCust);
          saveFirebaseDoc('customers', newCust.id, newCust);
          addedCount++;
        }
      });

      try {
        localStorage.setItem('hc_customers', JSON.stringify(currentList));
      } catch (e) {}

      return currentList;
    });

    return { addedCount, updatedCount };
  };

  const addCustomCategory = (category: string) => {
    const trimmed = category.trim();
    if (!trimmed || DEFAULT_CATEGORIES.includes(trimmed)) return;
    setCustomCategories(prev => {
      if (prev.includes(trimmed)) return prev;
      const next = [...prev, trimmed];
      try {
        localStorage.setItem('hc_custom_categories', JSON.stringify(next));
      } catch (e) {}
      return next;
    });
  };

  const deleteCustomCategory = (category: string) => {
    setCustomCategories(prev => {
      const next = prev.filter(c => c !== category);
      try {
        localStorage.setItem('hc_custom_categories', JSON.stringify(next));
      } catch (e) {}
      return next;
    });
  };

  const deleteBrand = (brand: string) => {
    setDeletedBrands(prev => {
      if (prev.includes(brand)) return prev;
      return [...prev, brand];
    });
    setMaterials(prev => {
      let changed = false;
      const next = prev.map(m => {
        if (m.brand && m.brand.trim().toLowerCase() === brand.trim().toLowerCase()) {
          changed = true;
          return { ...m, brand: undefined };
        }
        return m;
      });
      return changed ? next : prev;
    });
  };


  const addMaterial = (material: Omit<Material, 'id'>) => {
    const newId = `m${Date.now()}`;
    const isReadyMade = material.category === 'Ready-Made Bags' || material.unit === 'bags';
    const cleanImg = material.imageUrl ? cleanImageUrl(material.imageUrl) : undefined;
    
    const rawSurcharge = material.premiumSurcharge !== undefined 
      ? material.premiumSurcharge 
      : (!isReadyMade && material.retailSurcharge !== undefined ? material.retailSurcharge : (material.brandPremium !== undefined ? material.brandPremium : undefined));

    const finalMat: Omit<Material, 'id'> = { ...material };
    if (!isReadyMade && rawSurcharge !== undefined) {
      finalMat.premiumSurcharge = rawSurcharge;
      finalMat.brandPremium = rawSurcharge;
      finalMat.retailSurcharge = rawSurcharge;
    }

    const payload: Material = { 
      ...finalMat, 
      id: newId,
      imageUrl: cleanImg
    };
    if (payload.category && !DEFAULT_CATEGORIES.includes(payload.category)) {
      addCustomCategory(payload.category);
    }
    if (isReadyMade) {
      if (payload.imageUrl) {
        saveReadyMadeBagPhoto(newId, payload.name, payload.imageUrl);
      }
      if (payload.galleryImages && payload.galleryImages.length > 0) {
        saveReadyMadeMultiPhotos(newId, payload.galleryImages);
      }
    }
    setMaterials(prev => [...prev, payload]);
    saveFirebaseDoc('materials', newId, payload);
    saveToDirectGoogleSheets('Materials', newId, formatMaterialRow(payload));
  };

  const updateMaterial = (id: string, updates: Partial<Material>) => {
    if (updates.category && !DEFAULT_CATEGORIES.includes(updates.category)) {
      addCustomCategory(updates.category);
    }
    let updatedItem: Material | null = null;
    setMaterials(prev => {
      const idx = prev.findIndex(m => m.id === id);
      if (idx === -1) return prev;
      const m = prev[idx];
      const isReadyMade = (updates.category || m.category) === 'Ready-Made Bags' || (updates.unit || m.unit) === 'bags';
      const cleanImg = updates.imageUrl !== undefined ? (updates.imageUrl ? cleanImageUrl(updates.imageUrl) : undefined) : m.imageUrl;
      
      const finalUpdates: Partial<Material> = { ...updates };
      if (!isReadyMade) {
        const rawSurcharge = updates.premiumSurcharge !== undefined 
          ? updates.premiumSurcharge 
          : (updates.retailSurcharge !== undefined ? updates.retailSurcharge : (updates.brandPremium !== undefined ? updates.brandPremium : undefined));
        if (rawSurcharge !== undefined) {
          finalUpdates.premiumSurcharge = rawSurcharge;
          finalUpdates.brandPremium = rawSurcharge;
          finalUpdates.retailSurcharge = rawSurcharge;
        }
      }

      updatedItem = { 
        ...m, 
        ...finalUpdates, 
        imageUrl: cleanImg
      };
      const next = [...prev];
      next[idx] = updatedItem;
      return next;
    });

    if (updatedItem) {
      const updated = updatedItem as Material;
      const isReadyMade = updated.category === 'Ready-Made Bags' || updated.unit === 'bags';
      if (isReadyMade) {
        if (updated.imageUrl) {
          saveReadyMadeBagPhoto(id, updated.name, updated.imageUrl);
        } else if (updates.imageUrl === '' || updates.imageUrl === undefined || !updated.imageUrl) {
          removeReadyMadeBagPhoto(id, updated.name);
        }
        
        if (updates.galleryImages !== undefined) {
          saveReadyMadeMultiPhotos(id, updates.galleryImages);
        }
      }
      saveFirebaseDoc('materials', id, updated);
      saveToDirectGoogleSheets('Materials', id, formatMaterialRow(updated));
    }
  };

  const deleteMaterial = (id: string) => {
    setMaterials(prev => {
      const target = prev.find(m => m.id === id);
      if (target && (target.category === 'Ready-Made Bags' || target.unit === 'bags')) {
        removeReadyMadeBagPhoto(id, target.name);
      }
      const updated = prev.filter(m => m.id !== id);
      try {
        localStorage.setItem('hc_materials', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
    deleteFirebaseDoc('materials', id);
  };

  const addRecipe = (recipe: Omit<Recipe, 'id'>) => {
    const newId = `r${Date.now()}`;
    const priceVal = typeof recipe.retailPrice === 'number' 
      ? recipe.retailPrice 
      : (parseFloat(String(recipe.retailPrice)) || 0);
    
    const newRecipe: Recipe = {
      ...recipe,
      id: newId,
      retailPrice: priceVal,
      isHidden: Boolean(recipe.isHidden)
    };

    const payload = {
      ...newRecipe,
      price: priceVal,
      'Retail Price': priceVal,
      'RetailPrice': priceVal,
      'Price': priceVal,
      retail_price: priceVal,
      suggestedPrice: priceVal,
      'Suggested Price': priceVal,
      hidden: Boolean(recipe.isHidden),
      isHidden: Boolean(recipe.isHidden)
    };

    setRecipes(prev => [...prev, newRecipe]);
    saveFirebaseDoc('recipes', newId, newRecipe);
    saveToDirectGoogleSheets('Recipes', newId, formatRecipeRow(newRecipe));
  };

  const updateRecipe = (id: string, updates: Partial<Recipe>) => {
    let updatedItem: Recipe | null = null;
    setRecipes(prev => {
      const idx = prev.findIndex(r => r.id === id);
      if (idx === -1) return prev;
      const r = prev[idx];
      const priceVal = updates.retailPrice !== undefined
        ? (typeof updates.retailPrice === 'number' ? updates.retailPrice : (parseFloat(String(updates.retailPrice)) || 0))
        : r.retailPrice;

      updatedItem = { 
        ...r, 
        ...updates, 
        retailPrice: priceVal,
        isHidden: updates.isHidden !== undefined ? Boolean(updates.isHidden) : Boolean(r.isHidden)
      };
      const next = [...prev];
      next[idx] = updatedItem;
      return next;
    });

    if (updatedItem) {
      const updated = updatedItem as Recipe;
      const priceVal = updated.retailPrice;
      const payload = {
        ...updated,
        price: priceVal,
        'Retail Price': priceVal,
        'RetailPrice': priceVal,
        'Price': priceVal,
        retail_price: priceVal,
        suggestedPrice: priceVal,
        'Suggested Price': priceVal,
        hidden: Boolean(updated.isHidden),
        isHidden: Boolean(updated.isHidden)
      };

      saveFirebaseDoc('recipes', id, updated);
      saveToDirectGoogleSheets('Recipes', id, formatRecipeRow(updated));
    }
  };

  const toggleHideRecipe = (id: string) => {
    let updatedItem: Recipe | null = null;
    setRecipes(prev => {
      const idx = prev.findIndex(r => r.id === id);
      if (idx === -1) return prev;
      const r = prev[idx];
      const isHidden = !r.isHidden;
      updatedItem = { ...r, isHidden };
      const next = [...prev];
      next[idx] = updatedItem;
      return next;
    });

    if (updatedItem) {
      const updated = updatedItem as Recipe;
      const isHidden = updated.isHidden;
      const priceVal = updated.retailPrice;
      const payload = {
        ...updated,
        price: priceVal,
        'Retail Price': priceVal,
        'RetailPrice': priceVal,
        'Price': priceVal,
        retail_price: priceVal,
        suggestedPrice: priceVal,
        'Suggested Price': priceVal,
        hidden: isHidden,
        isHidden: isHidden
      };
      saveFirebaseDoc('recipes', id, updated);
      saveToDirectGoogleSheets('Recipes', id, formatRecipeRow(updated));
    }
  };

  const deleteRecipe = (id: string) => {
    setRecipes(prev => {
      const updated = prev.filter(r => r.id !== id);
      try {
        localStorage.setItem('hc_recipes', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
    deleteFirebaseDoc('recipes', id);
  };

  const addOrder = (order: Omit<Order, 'id' | 'date'>) => {
    const newId = `o${Date.now()}`;
    const date = new Date().toISOString().split('T')[0];
    
    // Deduct inventory locally
    const recipe = recipes.find(r => r.id === order.recipeId);
    
    // Automated check for missing or deficit materials
    let hasDelayedOrMissingMaterials = false;
    const missingMaterialsList: string[] = [];
    if (recipe) {
      const materialsNeeded = order.actualMaterials || recipe.materials || [];
      materialsNeeded.forEach(rm => {
        const mat = materials.find(m => m.id === rm.materialId);
        if (mat) {
          const availableStock = mat.stock || 0;
          if (availableStock < rm.quantity) {
            hasDelayedOrMissingMaterials = true;
            missingMaterialsList.push(`${mat.name} (Short: ${(rm.quantity - availableStock).toFixed(1)} ${mat.unit || 'units'})`);
          }
        } else {
          hasDelayedOrMissingMaterials = true;
          missingMaterialsList.push(`Unknown Material ID: ${rm.materialId}`);
        }
      });
    }

    // Set status to 'Delayed' automatically if materials are missing, else use placed/provided status
    const initialStatus = order.status || (hasDelayedOrMissingMaterials ? 'Delayed' : 'Placed');
    const payload: Order = { ...order, id: newId, date, status: initialStatus };

    if (recipe) {
      const materialsToDeduct = order.actualMaterials || recipe.materials;
      setMaterials(prevMats => {
        const newMaterials = [...prevMats];
        materialsToDeduct.forEach(rm => {
          const matIndex = newMaterials.findIndex(m => m.id === rm.materialId);
          if (matIndex >= 0) {
            const currentStock = newMaterials[matIndex].stock;
            const newStock = Math.max(0, parseFloat((currentStock - rm.quantity).toFixed(3)));
            newMaterials[matIndex] = {
              ...newMaterials[matIndex],
              stock: newStock
            };
          }
        });
        return newMaterials;
      });

      materialsToDeduct.forEach(rm => {
        const mat = materials.find(m => m.id === rm.materialId);
        if (mat) {
          const currentStock = mat.stock;
          const newStock = Math.max(0, parseFloat((currentStock - rm.quantity).toFixed(3)));
          const updatedMat = { ...mat, stock: newStock };
          saveFirebaseDoc('materials', updatedMat.id, updatedMat);
        }
      });
    }

    setOrders(prev => [payload, ...prev]);
    saveFirebaseDoc('orders', newId, payload);
    saveToDirectGoogleSheets('Orders', newId, formatOrderRow(payload));

    // Auto-update or register customer in client directory
    if (payload.customerName && payload.customerName.trim() && payload.customerName.toLowerCase() !== 'customer') {
      const cName = payload.customerName.trim();
      const cEmail = payload.customerEmail || (payload.customerContact?.includes('@') ? payload.customerContact.trim() : undefined);
      const cPhone = !payload.customerContact?.includes('@') && !payload.customerContact?.startsWith('@') && payload.customerContact && payload.customerContact.length > 5 ? payload.customerContact.trim() : undefined;
      const cInsta = payload.customerContact?.startsWith('@') ? payload.customerContact.trim().replace(/^@/, '') : undefined;
      const cAddress = payload.shippingAddress?.trim() || '';

      setCustomers(prev => {
        const existingIdx = prev.findIndex(c => 
          (cEmail && c.email && c.email.toLowerCase() === cEmail.toLowerCase()) ||
          (c.name.toLowerCase() === cName.toLowerCase())
        );
        const now = new Date().toISOString();
        if (existingIdx >= 0) {
          const existing = prev[existingIdx];
          const updates: Partial<Customer> = {};
          let changed = false;
          if (!existing.shippingAddress && cAddress) { updates.shippingAddress = cAddress; changed = true; }
          if (!existing.email && cEmail) { updates.email = cEmail; changed = true; }
          if (!existing.phone && cPhone) { updates.phone = cPhone; changed = true; }
          if (!existing.instagram && cInsta) { updates.instagram = cInsta; changed = true; }

          if (changed) {
            const updated = { ...existing, ...updates, updatedAt: now };
            const next = [...prev];
            next[existingIdx] = updated;
            saveFirebaseDoc('customers', updated.id, updated);
            try { localStorage.setItem('hc_customers', JSON.stringify(next)); } catch (e) {}
            return next;
          }
          return prev;
        } else if (cAddress || cEmail || cPhone || cInsta) {
          const newC: Customer = {
            id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            name: cName,
            email: cEmail,
            phone: cPhone,
            instagram: cInsta,
            shippingAddress: cAddress,
            createdAt: now,
            updatedAt: now
          };
          const next = [newC, ...prev];
          saveFirebaseDoc('customers', newC.id, newC);
          try { localStorage.setItem('hc_customers', JSON.stringify(next)); } catch (e) {}
          return next;
        }
        return prev;
      });
    }
    
    // 1. Auto-send placement / reservation confirmation email to customer (if email provided)
    const customerRecipient = payload.customerEmail || (payload.customerContact && payload.customerContact.includes('@') ? payload.customerContact.trim() : '');
    if (customerRecipient) {
      setTimeout(async () => {
        try {
          const rec = recipes.find(r => r.id === payload.recipeId);
          const readyMadeMaterial = materials.find(m => m.id === payload.recipeId || m.name === payload.recipeId);

          if (payload.isReservation) {
            // Customer 48-Hour Reservation Hold Email (Includes Business Logo!)
            const reservationEmail = buildCustomerReservationEmail(payload, rec, readyMadeMaterial);
            await fetch('/api/email/send', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                to: customerRecipient,
                subject: reservationEmail.subject,
                body: reservationEmail.text,
                html: reservationEmail.html
              })
            });
          } else if (payload.status === 'Delayed') {
            // ⚠️ Automated Delay / Missing Materials Notification Email Trigger!
            const bagName = rec?.name || readyMadeMaterial?.name || 'Handcrafted Bag';
            const subject = `⚠️ Delay Update: Your Handcrafted ${bagName} (Material Sourcing)`;
            const body = emailTemplateDelayed
              .replace(/\{\{customerName\}\}/g, payload.customerName || 'there')
              .replace(/\{\{recipeName\}\}/g, bagName)
              .replace(/\{\{yarnColor\}\}/g, payload.yarnColorName || 'Custom Selection')
              .replace(/\{\{orderId\}\}/g, payload.id.slice(-6).toUpperCase());
            const html = buildCustomerEmailHtml(body);
            await fetch('/api/email/send', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                to: customerRecipient,
                subject,
                body,
                html
              })
            });
          } else {
            // Standard Placement Confirmation Email with Redesigned professional layout and business logo!
            const confirmationEmail = buildCustomerOrderConfirmationEmail(payload, rec, readyMadeMaterial);
            await fetch('/api/email/send', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                to: customerRecipient,
                subject: confirmationEmail.subject,
                body: confirmationEmail.text,
                html: confirmationEmail.html
              })
            });
          }
        } catch(e) { console.error('Failed to send customer confirmation email', e); }
      }, 800);
    }

    // 2. Auto-send rich owner order notification email to hookanchain@gmail.com and robertavalos24@gmail.com
    setTimeout(async () => {
      try {
        const rec = recipes.find(r => r.id === payload.recipeId);
        const readyMadeMaterial = materials.find(m => m.id === payload.recipeId || m.name === payload.recipeId);
        const ownerNotification = buildOwnerOrderNotification(payload, rec, readyMadeMaterial, ownerNotificationEmails, materials);

        await fetch('/api/email/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: ownerNotification.to,
            subject: ownerNotification.subject,
            body: ownerNotification.text,
            html: ownerNotification.html
          })
        });
      } catch(e) {
        console.error('Failed to send owner notification email', e);
      }
    }, 1200);
    
    return payload;
  };

  const sendOwnerOrderNotification = async (orderId: string): Promise<{ success: boolean; message: string }> => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return { success: false, message: 'Order not found.' };

    const recipe = recipes.find(r => r.id === order.recipeId);
    const readyMadeMaterial = materials.find(m => m.id === order.recipeId || m.name === order.recipeId);
    const notification = buildOwnerOrderNotification(order, recipe, readyMadeMaterial, ownerNotificationEmails, materials);

    try {
      const response = await fetch('/api/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: notification.to,
          subject: notification.subject,
          body: notification.text,
          html: notification.html
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to send notification');
      }

      return { success: true, message: `Notification email sent to ${notification.to.join(', ')}!` };
    } catch (e: any) {
      return { success: false, message: e.message || 'Failed to send notification email via backend API.' };
    }
  };

  const sendCustomerEmail = async (orderId: string, customOptions?: { to?: string; subject?: string; body?: string; html?: string; isCrocheting?: boolean; isCompleted?: boolean; isPlaced?: boolean; isDelayed?: boolean; isReservation?: boolean; isReceipt?: boolean }): Promise<{ success: boolean; message: string; mailtoUrl?: string }> => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return { success: false, message: 'Order not found.' };

    const recipe = recipes.find(r => r.id === order.recipeId);
    const readyMadeMat = materials.find(m => m.id === order.recipeId || m.name === order.recipeId);
    const recipeName = recipe?.name || readyMadeMat?.name || 'Handcrafted Bag';
    const customerEmail = customOptions?.to || order.customerEmail || (order.customerContact && order.customerContact.includes('@') ? order.customerContact.trim() : '');

    const isReservation = customOptions?.isReservation || Boolean(order.isReservation);
    const isCompleted = customOptions?.isCompleted || order.status === 'Completed' || order.status === 'Paid & Complete' || order.status === 'Unpaid & Complete';
    const isPlaced = customOptions?.isPlaced || order.status === 'Placed';
    const isDelayed = customOptions?.isDelayed || order.status === 'Delayed';


    const isReceipt = customOptions?.isReceipt;

    let defaultSubject = `🧶 Update on your handcrafted ${recipeName}: We've started crocheting!`;

    let defaultBody = emailTemplateCrocheting;
    let customHtml = '';


    if (isReceipt) {
      defaultSubject = `🧾 Receipt for your Handcrafted ${recipeName}`;
      defaultBody = `Thank you for your payment!

Your order for the ${recipeName} is now fully paid and complete.

Order ID: ${order.id}
Customer: ${order.customerName}
Amount Paid: $${order.customPrice || recipe?.price || 0}

We appreciate your business!`;
    } else if (isReservation) {

      const resEmail = buildCustomerReservationEmail(order, recipe, readyMadeMat);
      defaultSubject = resEmail.subject;
      defaultBody = resEmail.text;
      customHtml = resEmail.html;
    } else if (isCompleted) {
      defaultSubject = `✨ Great news! Your handcrafted ${recipeName} is finished and ready!`;
      defaultBody = emailTemplateCompleted;
    } else if (isDelayed) {
      defaultSubject = `⚠️ Update on your handcrafted ${recipeName} (Material Sourcing)`;
      defaultBody = emailTemplateDelayed;
    } else if (isPlaced) {
      defaultSubject = `🧶 Order Received: Your Handcrafted ${recipeName}!`;
      defaultBody = emailTemplatePlaced;
    }

    const compiledDefaultBody = isReservation 
      ? defaultBody
      : defaultBody
        .replace(/\{\{customerName\}\}/g, order.customerName || 'there')
        .replace(/\{\{recipeName\}\}/g, recipeName)
        .replace(/\{\{yarnColor\}\}/g, order.yarnColorName || 'Custom Selection')
        .replace(/\{\{orderId\}\}/g, order.id.slice(-6).toUpperCase());

    const subject = customOptions?.subject || defaultSubject;
    const body = customOptions?.body || compiledDefaultBody;
    const html = customOptions?.html || customHtml || buildCustomerEmailHtml(body);

    const mailtoUrl = customerEmail 
      ? `mailto:${encodeURIComponent(customerEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
      : undefined;

    if (!customerEmail) {
      return { 
        success: false, 
        message: 'No email address found for this customer.',
        mailtoUrl 
      };
    }

    try {
      // Build branded HTML if customHtml isn't provided (e.g. from reservations which might have their own formatting)
      const finalHtml = customHtml || (html || buildCustomerEmailHtml(body));

      const response = await fetch('/api/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          to: customerEmail, 
          bcc: isReceipt && ownerNotificationEmails.length > 0 ? ownerNotificationEmails.join(',') : undefined,
          subject, 
          body, 
          html: finalHtml 
        })
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Failed to send email');
      }

      return { success: true, message: 'Email notification sent successfully via backend!', mailtoUrl };
    } catch (e: any) {
      console.error('Email API Error:', e);
      return { 
        success: false, 
        message: e.message || 'Failed to send email via backend API. You can use the fallback button.', 
        mailtoUrl 
      };
    }
  };

  const updateOrderStatus = (id: string, status: OrderStatus) => {
    let updatedItem: Order | null = null;
    setOrders(prev => {
      const idx = prev.findIndex(o => o.id === id);
      if (idx === -1) return prev;
      updatedItem = { ...prev[idx], status };
      const next = [...prev];
      next[idx] = updatedItem;
      return next;
    });

    if (updatedItem) {
      const updated = updatedItem as Order;
      saveFirebaseDoc('orders', id, updated);
      saveToDirectGoogleSheets('Orders', id, formatOrderRow(updated));
      
      if (status === 'Crocheting' && autoSendCrochetEmail && updated.customerContact && updated.customerContact.includes('@')) {
        sendCustomerEmail(id, { isCrocheting: true });
      }
      if (status === 'Delayed' && autoSendCrochetEmail && updated.customerContact && updated.customerContact.includes('@')) {
        sendCustomerEmail(id, { isDelayed: true });
      }
      if (status === 'Completed' && autoSendCrochetEmail && updated.customerContact && updated.customerContact.includes('@')) {
        sendCustomerEmail(id, { isCompleted: true });
      }
      
      if (status === 'Paid & Complete' && updated.customerContact && updated.customerContact.includes('@')) {
        sendCustomerEmail(id, { isReceipt: true }).then(res => {
          if (res.success) {
            updateOrder(id, { receiptEmailSent: true, receiptSentAt: new Date().toISOString() });
          }
        });
      }
    }
  };

  const updateOrder = (id: string, updates: Partial<Order>) => {
    let updatedItem: Order | null = null;
    setOrders(prev => {
      const idx = prev.findIndex(o => o.id === id);
      if (idx === -1) return prev;
      updatedItem = { ...prev[idx], ...updates };
      const next = [...prev];
      next[idx] = updatedItem;
      return next;
    });

    if (updatedItem) {
      const updated = updatedItem as Order;
      saveFirebaseDoc('orders', id, updated);
      saveToDirectGoogleSheets('Orders', id, formatOrderRow(updated));

      if (updated.customerName && (updated.shippingAddress || updated.customerEmail || updated.customerContact)) {
        const cName = updated.customerName.trim();
        const cEmail = updated.customerEmail || (updated.customerContact?.includes('@') ? updated.customerContact.trim() : undefined);
        const cAddress = updated.shippingAddress?.trim();
        setCustomers(prev => {
          const idx = prev.findIndex(c => 
            (cEmail && c.email && c.email.toLowerCase() === cEmail.toLowerCase()) ||
            (c.name.toLowerCase() === cName.toLowerCase())
          );
          if (idx >= 0) {
            const existing = prev[idx];
            const updates: Partial<Customer> = {};
            let changed = false;
            if (cAddress && existing.shippingAddress !== cAddress) { updates.shippingAddress = cAddress; changed = true; }
            if (cEmail && !existing.email) { updates.email = cEmail; changed = true; }
            if (changed) {
              const updatedC = { ...existing, ...updates, updatedAt: new Date().toISOString() };
              const next = [...prev];
              next[idx] = updatedC;
              saveFirebaseDoc('customers', updatedC.id, updatedC);
              try { localStorage.setItem('hc_customers', JSON.stringify(next)); } catch (e) {}
              return next;
            }
          }
          return prev;
        });
      }
    }
  };

  const deleteOrder = (id: string) => {
    setOrders(prev => {
      const updated = prev.filter(o => o.id !== id);
      try {
        localStorage.setItem('hc_orders', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
    deleteFirebaseDoc('orders', id);
  };

  const [lastBackupTime, setLastBackupTime] = useState<string | null>(() => {
    try {
      return localStorage.getItem('hook_and_chain_last_backup') || null;
    } catch {
      return null;
    }
  });

  const [isRestoreModalOpen, setIsRestoreModalOpen] = useState(false);
  const openRestoreModal = useCallback(() => setIsRestoreModalOpen(true), []);
  const closeRestoreModal = useCallback(() => setIsRestoreModalOpen(false), []);

  const [snapshotTime, setSnapshotTime] = useState<string | null>(() => {
    try {
      return localStorage.getItem('hc_snapshot_time') || null;
    } catch {
      return null;
    }
  });

  const [hasSnapshot, setHasSnapshot] = useState<boolean>(() => {
    try {
      return !!localStorage.getItem('hc_auto_snapshot');
    } catch {
      return false;
    }
  });

  // Save an auto-snapshot whenever materials, recipes, or orders update (throttled/saved)
  useEffect(() => {
    try {
      const currentTheme = localStorage.getItem('chunky_crochet_app_theme_v3') || localStorage.getItem('hc_store_theme') || 'artisan';
      const snapshot = {
        timestamp: new Date().toISOString(),
        theme: currentTheme,
        customCategories,
        materials,
        recipes,
        orders,
        customers,
        vipSubscribers,
        socialPosts,
        socialBrandConfig
      };
      localStorage.setItem('hc_auto_snapshot', JSON.stringify(snapshot));
      const formatted = new Date().toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      localStorage.setItem('hc_snapshot_time', formatted);
      setSnapshotTime(formatted);
      setHasSnapshot(true);
    } catch (e) {
      console.warn('Could not save auto-snapshot', e);
    }
  }, [materials, recipes, orders, customers, customCategories, vipSubscribers, socialPosts, socialBrandConfig]);

  const exportBackup = () => {
    const now = new Date();
    const isoString = now.toISOString();
    const dateStr = isoString.split('T')[0];
    const timeStr = `${String(now.getHours()).padStart(2, '0')}-${String(now.getMinutes()).padStart(2, '0')}-${String(now.getSeconds()).padStart(2, '0')}`;
    const currentTheme = localStorage.getItem('chunky_crochet_app_theme_v3') || localStorage.getItem('hc_store_theme') || 'artisan';
    
    const data = {
      app: 'Hook & Chain Atelier Backup',
      version: '1.0',
      theme: currentTheme,
      exportDate: isoString,
      exportTimestamp: now.getTime(),
      customCategories,
      materials,
      recipes,
      orders,
      customers,
      vipSubscribers,
      socialPosts,
      socialBrandConfig
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hook-and-chain-backup-${dateStr}_${timeStr}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    const formattedTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setLastBackupTime(formattedTime);
    try {
      localStorage.setItem('hook_and_chain_last_backup', formattedTime);
    } catch (e) {
      console.warn('Could not save last backup time to localStorage', e);
    }
  };

  const importData = (data: { materials: Material[], recipes: Recipe[], orders: Order[], customers?: Customer[], customCategories?: string[], theme?: string, vipSubscribers?: VipSubscriber[], socialPosts?: SocialFeedPost[], socialBrandConfig?: any }) => {
    if (data.theme) {
      try {
        localStorage.setItem('chunky_crochet_app_theme_v3', data.theme);
        localStorage.setItem('hc_store_theme', data.theme);
        window.dispatchEvent(new StorageEvent('storage', {
          key: 'chunky_crochet_app_theme_v3',
          newValue: data.theme
        }));
      } catch (e) {
        console.warn('Could not restore theme from backup', e);
      }
    }
    const normMats = data.materials ? normalizeMaterials(data.materials) : materials;
    if (data.materials) setMaterials(normMats);
    if (data.recipes) setRecipes(normalizeRecipes(data.recipes, normMats));
    if (data.orders) setOrders(data.orders);
    if (data.customers && Array.isArray(data.customers)) {
      setCustomers(normalizeCustomers(data.customers));
    }
    if (data.customCategories && Array.isArray(data.customCategories)) {
      setCustomCategories(Array.from(new Set([...DEFAULT_CATEGORIES, ...data.customCategories])));
    }
    if (data.vipSubscribers && Array.isArray(data.vipSubscribers)) {
      setVipSubscribers(data.vipSubscribers);
    }
    if (data.socialPosts && Array.isArray(data.socialPosts)) {
      setSocialPosts(data.socialPosts);
    }
    if (data.socialBrandConfig && typeof data.socialBrandConfig === 'object') {
      setSocialBrandConfigState(prev => ({ ...prev, ...data.socialBrandConfig }));
    }
  };

  const restoreSnapshot = (): boolean => {
    try {
      const saved = localStorage.getItem('hc_auto_snapshot');
      if (!saved) return false;
      const data = JSON.parse(saved);
      if (data) {
        importData(data);
        return true;
      }
      return false;
    } catch (e) {
      console.error('Error restoring snapshot:', e);
      return false;
    }
  };

  const restoreDefaults = () => {
    setMaterials(INITIAL_MATERIALS);
    setRecipes(INITIAL_RECIPES);
    setOrders(INITIAL_ORDERS);
    setCustomCategories([]);
  };

  return (
    <AppContext.Provider value={{
      materials, recipes, orders,
      customCategories, addCustomCategory, deleteCustomCategory, deletedBrands, deleteBrand,
      addMaterial, updateMaterial, deleteMaterial, 
      addRecipe, updateRecipe, deleteRecipe, toggleHideRecipe,
      bagPatterns, addBagPattern, updateBagPattern, deleteBagPattern, resetDefaultPatterns,
      addOrder, updateOrder, updateOrderStatus, deleteOrder,
      customers, addCustomer, updateCustomer, deleteCustomer, syncCustomersFromOrders,
      importData,
      exportBackup,
      lastBackupTime,
      isRestoreModalOpen,
      openRestoreModal,
      closeRestoreModal,
      restoreDefaults,
      restoreSnapshot,
      hasSnapshot,
      snapshotTime,
      paymentLink, setPaymentLink, acceptOnlinePayments, setAcceptOnlinePayments, emailTemplatePlaced, setEmailTemplatePlaced, emailTemplateCrocheting, setEmailTemplateCrocheting, emailTemplateCompleted, setEmailTemplateCompleted, emailTemplateDelayed, setEmailTemplateDelayed, isLoadingCloud, syncError, autoSendCrochetEmail, setAutoSendCrochetEmail, hideSoldOutReadyMadeBags, setHideSoldOutReadyMadeBags, sendCustomerEmail,
      ownerNotificationEmails, setOwnerNotificationEmails, sendOwnerOrderNotification,
      vipSubscribers, addVipSubscriber, removeVipSubscriber, clearAllVipSubscribers,
      socialPosts, addSocialPost, updateSocialPost, deleteSocialPost,
      socialBrandConfig, updateSocialBrandConfig,
      googleUser, googleToken, googleSpreadsheetId, googleSpreadsheetUrl,
      setGoogleSpreadsheetId, connectGoogleAccount, disconnectGoogleAccount,
      createOrConnectSpreadsheet, syncEverythingToGoogleSheets,
      isSyncingGoogleSheets, googleSyncMessage,
      isSyncingFirebase, firebaseSyncMessage, saveAllToFirebase, loadAllFromFirebase,
      adminPin, setAdminPin, isAdminAuthenticated, setIsAdminAuthenticated,
      loginAdmin, logoutAdmin, isAdminModalOpen, openAdminModal, closeAdminModal
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useAppContext must be used within an AppProvider');
  return context;
}
